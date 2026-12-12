import { randomBytes } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ActivityVerb,
  AppointmentSource,
  AppointmentVisibility,
  AttendeeResponse,
  CalendarProvider,
  Prisma,
  PushScope,
  Right,
} from '@prisma/client';
import { DateTime } from 'luxon';
import { AppointmentsService } from '../appointments/appointments.service';
import { ClockService } from '../common/clock/clock.service';
import { AppException } from '../common/errors/app.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../common/prisma/prisma.service';
import { RedisService } from '../common/redis/redis.service';
import { HouseholdsService } from '../households/households.service';
import { adressePubliqueUtilisable } from '../network/network.service';
import type { LocalDate } from '../tasks/recurrence';
import { ClientCalDav, decouvrir } from './caldav';
import { chiffrer, dechiffrer } from './chiffrement';
import type { ReglagesAgendaDto } from './dto';
import { AccesRefuse, type AgendaDuCompte, Conflit, type Fournisseur, Introuvable, type Ressource } from './fournisseur';
import {
  adresseDAutorisation,
  adressesGoogle,
  ClientGoogle,
  type ClientOAuth,
  echangerCode,
  type JetonsGoogle,
  pkce,
} from './google';
import {
  type EvenementDistant,
  type Note,
  rapprocher,
  type RendezVousFoyer,
  type Suppressions,
} from './rapprochement';

/** Ce que le foyer voit d'un créneau importé « sans titre ». Neutre : il vaut pour tout le monde. */
export const OCCUPE = 'Indisponible';
/** Les jours à venir que l'on synchronise. */
export const JOURS = 90;
/** Les jours passés que l'import garde à jour. */
const JOURS_PASSES = 7;
const JOURNAL_MAX = 30;
const RETOUR_COLLER = 'http://localhost';

interface AgendaEnregistre {
  id: string;
  name: string;
  color: string | null;
  selected: boolean;
}

export interface EntreeJournal {
  kind: string;
  text: string;
  at: string;
}

type Identifiants =
  | ({ kind: 'google' } & JetonsGoogle)
  | { kind: 'caldav'; server: string; username: string; password: string };

interface EtatOAuth {
  userId: string;
  verificateur: string;
  compteId: string | null;
  retour: string;
}

type Compte = Prisma.CalendarAccountGetPayload<object>;

interface Foyer {
  id: string;
  name: string;
  timezone: string;
}

@Injectable()
export class CalendarsService {
  private readonly logger = new Logger(CalendarsService.name);
  /** Un compte à la fois : deux passages simultanés écriraient deux fois. */
  private readonly enCours = new Set<string>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly clock: ClockService,
    private readonly redis: RedisService,
    private readonly households: HouseholdsService,
    private readonly appointments: AppointmentsService,
  ) {}

  // ── Lecture ────────────────────────────────────────────────────────

  async liste(userId: string) {
    const comptes = await this.prisma.calendarAccount.findMany({
      where: { userId, deletedAt: null },
      orderBy: { createdAt: 'asc' },
    });
    const foyer = await this.foyer();
    return Promise.all(comptes.map((c) => this.vue(c, foyer)));
  }

  async un(userId: string, id: string) {
    const compte = await this.exiger(userId, id);
    const foyer = await this.foyer();
    const vue = await this.vue(compte, foyer);
    const [participe, tous] = await Promise.all([
      this.rendezVousDuFoyer(compte, foyer, PushScope.PARTICIPATING),
      this.rendezVousDuFoyer(compte, foyer, PushScope.ALL),
    ]);
    return { ...vue, scopeCounts: { PARTICIPATING: participe.length, ALL: tous.length } };
  }

  private async vue(c: Compte, foyer: Foyer) {
    const maintenant = this.clock.now();
    const [importes, envoyes] = await Promise.all([
      this.prisma.externalEvent.count({
        where: { calendarAccountId: c.id, appointment: { endAt: { gte: maintenant }, deletedAt: null } },
      }),
      this.prisma.pushedEvent.count({
        where: { calendarAccountId: c.id, key: { not: null }, endAt: { gte: maintenant } },
      }),
    ]);
    return {
      id: c.id,
      provider: c.provider,
      displayName: c.displayName,
      accountLabel: c.accountLabel,
      server: c.provider === CalendarProvider.CALDAV && c.homeUrl ? new URL(c.homeUrl).host : null,
      isActive: c.isActive,
      activatedAt: c.activatedAt,
      lastSyncAt: c.lastSyncAt,
      lastError: c.lastError,
      lastErrorAt: c.lastErrorAt,
      busyOnly: c.busyOnly,
      defaultVisibility: c.defaultVisibility,
      calendars: c.calendars as unknown as AgendaEnregistre[],
      pushEnabled: c.pushEnabled,
      pushScope: c.pushScope,
      pushVisibility: c.pushVisibility,
      pushCalendarName: c.pushCalendarId ? foyer.name : null,
      householdName: foyer.name,
      pendingDeletions: c.pendingDeletions as unknown as { key: string; title: string }[],
      journal: c.journal as unknown as EntreeJournal[],
      importedCount: importes,
      pushedCount: envoyes,
    };
  }

  // ── Lier un compte ─────────────────────────────────────────────────

  async lierCalDav(userId: string, dto: { server: string; username: string; password: string; displayName?: string }) {
    const ids = { utilisateur: dto.username, motDePasse: dto.password };
    const foyer = await this.foyer();
    let home: string;
    let agendas: AgendaDuCompte[];
    try {
      ({ home } = await decouvrir(dto.server, ids));
      agendas = await new ClientCalDav({ ...ids, home, nom: 'CalDAV', fuseau: foyer.timezone }).agendas();
    } catch (e) {
      throw this.erreurDeLiaison(e);
    }
    if (agendas.length === 0) {
      throw AppException.badRequest(ErrorCode.CALENDAR_LINK_FAILED, 'Ce compte n’a aucun agenda d’événements.');
    }
    const nom = dto.displayName?.trim() || nomDuService(dto.server);
    const compte = await this.prisma.calendarAccount.create({
      data: {
        userId,
        provider: CalendarProvider.CALDAV,
        displayName: nom,
        accountLabel: dto.username,
        homeUrl: home,
        credentials: this.chiffrer({ kind: 'caldav', server: dto.server, username: dto.username, password: dto.password }),
        calendars: fusionner([], agendas, null) as unknown as Prisma.InputJsonValue,
      },
    });
    return this.vue(compte, foyer);
  }

  /** Un nouveau mot de passe d'application, après un refus : la synchronisation reprend. */
  async motDePasseCalDav(userId: string, id: string, motDePasse: string) {
    const compte = await this.exiger(userId, id);
    if (compte.provider !== CalendarProvider.CALDAV || !compte.homeUrl) throw AppException.notFound();
    const ids = this.identifiants(compte);
    if (ids.kind !== 'caldav') throw AppException.notFound();
    const foyer = await this.foyer();
    try {
      await new ClientCalDav({ utilisateur: ids.username, motDePasse, home: compte.homeUrl, nom: compte.displayName, fuseau: foyer.timezone }).agendas();
    } catch (e) {
      throw this.erreurDeLiaison(e);
    }
    await this.prisma.calendarAccount.update({
      where: { id },
      data: {
        credentials: this.chiffrer({ ...ids, password: motDePasse }),
        isActive: true,
        lastError: null,
        lastErrorAt: null,
        journal: this.journal(compte, [{ kind: 'REPRIS', text: `${compte.displayName} : mot de passe accepté, la synchronisation reprend.` }]),
      },
    });
    void this.synchroniser(id);
    return this.un(userId, id);
  }

  private erreurDeLiaison(e: unknown): AppException {
    if (e instanceof AccesRefuse) {
      return AppException.badRequest(ErrorCode.CALENDAR_AUTH_FAILED, 'Le serveur refuse cet identifiant ou ce mot de passe.');
    }
    return AppException.badRequest(
      ErrorCode.CALENDAR_LINK_FAILED,
      e instanceof Error ? e.message : 'Ce serveur ne répond pas comme un serveur CalDAV.',
    );
  }

  // ── Google ─────────────────────────────────────────────────────────

  private adressesGoogle() {
    return adressesGoogle(this.config.get<string>('MH_GOOGLE_BASE_URL'));
  }

  /** Les identifiants Google du serveur : les variables d'environnement d'abord, puis l'administration. */
  async clientGoogle(): Promise<{ client: ClientOAuth; source: 'env' | 'server' } | null> {
    const id = this.config.get<string>('MH_GOOGLE_CLIENT_ID');
    const secret = this.config.get<string>('MH_GOOGLE_CLIENT_SECRET');
    if (id && secret) return { client: { clientId: id, clientSecret: secret }, source: 'env' };
    const foyer = await this.prisma.household.findFirst({ where: { deletedAt: null }, select: { googleClient: true } });
    if (!foyer?.googleClient) return null;
    try {
      return { client: dechiffrer<ClientOAuth>(this.secret(), foyer.googleClient), source: 'server' };
    } catch {
      return null;
    }
  }

  /**
   * Google ne revient que vers une adresse publique en HTTPS, ou vers
   * « localhost » pour une application de bureau. Sans adresse publique,
   * on colle l'adresse où Google a fini.
   */
  modeGoogle(): { mode: 'web' | 'coller'; retour: string } {
    const publique = this.config.get<string>('MH_PUBLIC_URL') ?? '';
    if (adressePubliqueUtilisable(publique)) {
      return { mode: 'web', retour: `${publique.replace(/\/+$/, '')}/calendars/google/callback` };
    }
    return { mode: 'coller', retour: RETOUR_COLLER };
  }

  async etatGoogle() {
    const c = await this.clientGoogle();
    const { mode, retour } = this.modeGoogle();
    return {
      configured: c !== null,
      source: c?.source ?? null,
      clientId: c?.client.clientId ?? null,
      mode,
      redirectUri: mode === 'web' ? retour : null,
    };
  }

  async enregistrerClientGoogle(client: ClientOAuth) {
    const foyer = await this.foyer();
    await this.prisma.household.update({
      where: { id: foyer.id },
      data: { googleClient: this.chiffrer({ clientId: client.clientId.trim(), clientSecret: client.clientSecret.trim() }) },
    });
    return this.etatGoogle();
  }

  async effacerClientGoogle() {
    const foyer = await this.foyer();
    await this.prisma.household.update({ where: { id: foyer.id }, data: { googleClient: null } });
    return this.etatGoogle();
  }

  async demarrerGoogle(userId: string, compteId?: string) {
    const c = await this.clientGoogle();
    if (!c) {
      throw AppException.badRequest(
        ErrorCode.GOOGLE_NOT_CONFIGURED,
        'Google n’est pas encore configuré sur ce serveur : c’est à faire dans Administration › Agendas.',
      );
    }
    if (compteId) await this.exiger(userId, compteId);
    const { mode, retour } = this.modeGoogle();
    const etat = randomBytes(24).toString('base64url');
    const { verificateur, defi } = pkce();
    const valeur: EtatOAuth = { userId, verificateur, compteId: compteId ?? null, retour };
    await this.redis.client.set(`agendas:google:${etat}`, JSON.stringify(valeur), 'EX', 900);
    return { url: adresseDAutorisation(this.adressesGoogle(), c.client.clientId, retour, etat, defi), mode };
  }

  /** Le mode « coller » : l'adresse où Google a fini, recopiée par la personne. */
  async terminerGoogleCollee(userId: string, adresse: string) {
    let url: URL;
    try {
      url = new URL(adresse.trim());
    } catch {
      throw AppException.badRequest(ErrorCode.OAUTH_STATE_INVALID, 'Ce n’est pas une adresse : copiez toute la barre d’adresse.');
    }
    const erreur = url.searchParams.get('error');
    if (erreur) {
      throw AppException.badRequest(ErrorCode.OAUTH_STATE_INVALID, 'Google n’a pas donné l’accès : recommencez, et acceptez les deux autorisations.');
    }
    const etat = url.searchParams.get('state');
    const code = url.searchParams.get('code');
    if (!etat || !code) {
      throw AppException.badRequest(ErrorCode.OAUTH_STATE_INVALID, 'Cette adresse ne vient pas de Google : il y manque le code.');
    }
    const id = await this.terminerGoogle(etat, code, userId);
    return this.un(userId, id);
  }

  /** Échange le code contre un accès durable, et crée ou reconnecte le compte. Rend son identifiant. */
  async terminerGoogle(etat: string, code: string, userIdAttendu: string | null): Promise<string> {
    const cle = `agendas:google:${etat}`;
    const brut = await this.redis.client.get(cle);
    if (!brut) {
      throw AppException.badRequest(ErrorCode.OAUTH_STATE_INVALID, 'Ce lien a expiré : recommencez la liaison depuis « Mes agendas ».');
    }
    await this.redis.client.del(cle);
    const e = JSON.parse(brut) as EtatOAuth;
    if (userIdAttendu && e.userId !== userIdAttendu) {
      throw AppException.badRequest(ErrorCode.OAUTH_STATE_INVALID, 'Cette liaison a été commencée depuis un autre compte.');
    }
    const c = await this.clientGoogle();
    if (!c) throw AppException.badRequest(ErrorCode.GOOGLE_NOT_CONFIGURED, 'Google n’est plus configuré sur ce serveur.');
    const foyer = await this.foyer();
    let jetons: JetonsGoogle;
    let agendas: AgendaDuCompte[];
    try {
      jetons = await echangerCode(this.adressesGoogle(), c.client, code, e.retour, e.verificateur);
      agendas = await new ClientGoogle({ adresses: this.adressesGoogle(), client: c.client, jetons, fuseau: foyer.timezone }).agendas();
    } catch (err) {
      throw AppException.badRequest(
        ErrorCode.CALENDAR_LINK_FAILED,
        err instanceof Error ? err.message : 'Google n’a pas répondu comme prévu.',
      );
    }
    const libelle = agendas.find((a) => a.principal)?.id ?? null;
    const credentials = this.chiffrer({ kind: 'google', ...jetons });

    const existant = e.compteId
      ? await this.prisma.calendarAccount.findFirst({ where: { id: e.compteId, userId: e.userId, deletedAt: null } })
      : libelle
        ? await this.prisma.calendarAccount.findFirst({
            where: { userId: e.userId, provider: CalendarProvider.GOOGLE, accountLabel: libelle, deletedAt: null },
          })
        : null;
    if (existant) {
      await this.prisma.calendarAccount.update({
        where: { id: existant.id },
        data: {
          credentials,
          accountLabel: libelle ?? existant.accountLabel,
          isActive: true,
          lastError: null,
          lastErrorAt: null,
          calendars: fusionner(existant.calendars as unknown as AgendaEnregistre[], agendas, existant.pushCalendarId) as unknown as Prisma.InputJsonValue,
          journal: this.journal(existant, [{ kind: 'REPRIS', text: 'Google : accès rétabli, la synchronisation reprend.' }]),
        },
      });
      if (existant.activatedAt) void this.synchroniser(existant.id);
      return existant.id;
    }
    const compte = await this.prisma.calendarAccount.create({
      data: {
        userId: e.userId,
        provider: CalendarProvider.GOOGLE,
        displayName: 'Google Agenda',
        accountLabel: libelle,
        credentials,
        calendars: fusionner([], agendas, null) as unknown as Prisma.InputJsonValue,
      },
    });
    return compte.id;
  }

  // ── Réglages, essai, activation ───────────────────────────────────

  /**
   * L'essai à blanc : ce que fera la première synchronisation, sans rien
   * écrire, ni ici ni chez le fournisseur.
   */
  async essai(userId: string, id: string, dto: ReglagesAgendaDto) {
    const compte = await this.exiger(userId, id);
    const foyer = await this.foyer();
    const f = await this.fournisseur(compte, foyer);
    const { de, a } = this.fenetreImport(foyer);
    let agendas: AgendaDuCompte[];
    try {
      agendas = await f.agendas();
    } catch (e) {
      throw this.erreurDeLiaison(e);
    }
    const choisis = agendas.filter((x) => dto.selected.includes(x.id) && x.id !== compte.pushCalendarId);
    const parAgenda: { name: string; count: number }[] = [];
    for (const agenda of choisis) {
      try {
        const fois = await f.fois(agenda.id, de, a);
        parAgenda.push({ name: agenda.nom, count: fois.filter((x) => !x.annule && !x.libre).length });
      } catch (e) {
        throw this.erreurDeLiaison(e);
      }
    }
    let push = null;
    if (dto.pushEnabled) {
      const rv = await this.rendezVousDuFoyer(compte, foyer, dto.pushScope);
      push = {
        calendarName: foyer.name,
        create: !compte.pushCalendarId,
        count: rv.length,
        examples: rv.slice(0, 3).map((r) => ({ title: r.titre, startAt: r.debut, allDay: r.journee })),
        untouched: agendas.filter((x) => x.id !== compte.pushCalendarId).map((x) => x.nom),
      };
    }
    return {
      provider: f.nom,
      days: JOURS,
      import: { total: parAgenda.reduce((s, x) => s + x.count, 0), calendars: parAgenda, busyOnly: dto.busyOnly },
      push,
    };
  }

  /** Enregistre les réglages et active la synchronisation, puis la lance. */
  async reglages(userId: string, id: string, dto: ReglagesAgendaDto) {
    const compte = await this.exiger(userId, id);
    const agendas = (compte.calendars as unknown as AgendaEnregistre[]).map((x) => ({
      ...x,
      selected: dto.selected.includes(x.id),
    }));
    await this.prisma.calendarAccount.update({
      where: { id },
      data: {
        calendars: agendas,
        busyOnly: dto.busyOnly,
        defaultVisibility: dto.defaultVisibility,
        pushEnabled: dto.pushEnabled,
        pushScope: dto.pushScope,
        pushVisibility: dto.pushVisibility,
        displayName: dto.displayName?.trim() || compte.displayName,
        activatedAt: compte.activatedAt ?? this.clock.now(),
      },
    });
    await this.synchroniser(id);
    return this.un(userId, id);
  }

  async synchroniserMaintenant(userId: string, id: string) {
    await this.exiger(userId, id);
    await this.synchroniser(id);
    return this.un(userId, id);
  }

  async repondreSuppressions(userId: string, id: string, reponse: 'CONFIRM' | 'KEEP') {
    await this.exiger(userId, id);
    await this.prisma.calendarAccount.update({
      where: { id },
      data: { deletionAnswer: reponse === 'CONFIRM' ? 'CONFIRMEES' : 'REFUSEES' },
    });
    await this.synchroniser(id);
    return this.un(userId, id);
  }

  /**
   * Retirer un compte : ce qu'il avait importé quitte le foyer. L'agenda
   * dédié reste chez le fournisseur, sauf si on demande de le supprimer.
   */
  async retirer(userId: string, id: string, supprimerAgenda: boolean): Promise<void> {
    const compte = await this.exiger(userId, id);
    if (supprimerAgenda && compte.pushCalendarId) {
      try {
        const f = await this.fournisseur(compte, await this.foyer());
        await f.supprimerAgenda(compte.pushCalendarId);
      } catch (e) {
        this.logger.warn(`Agenda dédié non supprimé (${id}) : ${e instanceof Error ? e.message : String(e)}`);
      }
    }
    await this.prisma.$transaction([
      this.prisma.appointment.updateMany({
        where: { calendarAccountId: id, source: AppointmentSource.IMPORTED, deletedAt: null },
        data: { deletedAt: this.clock.now() },
      }),
      this.prisma.calendarAccount.delete({ where: { id } }),
    ]);
  }

  // ── La synchronisation ────────────────────────────────────────────

  /** Le passage de tous les quarts d'heure : chaque compte pour lui, une erreur n'arrête pas les autres. */
  async synchroniserTout(): Promise<{ accounts: number }> {
    const comptes = await this.prisma.calendarAccount.findMany({
      where: { deletedAt: null, isActive: true, activatedAt: { not: null }, user: { deletedAt: null } },
      select: { id: true },
    });
    for (const c of comptes) await this.synchroniser(c.id);
    return { accounts: comptes.length };
  }

  async synchroniser(id: string): Promise<void> {
    if (this.enCours.has(id)) return;
    this.enCours.add(id);
    try {
      await this.passage(id);
    } finally {
      this.enCours.delete(id);
    }
  }

  private async passage(id: string): Promise<void> {
    const compte = await this.prisma.calendarAccount.findFirst({ where: { id, deletedAt: null } });
    if (!compte || !compte.isActive || !compte.activatedAt) return;
    const user = await this.prisma.user.findFirst({
      where: { id: compte.userId, deletedAt: null },
      select: { id: true, status: { select: { rights: true } } },
    });
    if (!user) return;
    const foyer = await this.foyer();
    const notes: Omit<EntreeJournal, 'at'>[] = [];
    let f: Fournisseur | null = null;
    try {
      f = await this.fournisseur(compte, foyer);
      const agendas = await f.agendas();
      const choix = fusionner(compte.calendars as unknown as AgendaEnregistre[], agendas, compte.pushCalendarId);
      await this.prisma.calendarAccount.update({
        where: { id },
        data: { calendars: choix as unknown as Prisma.InputJsonValue },
      });
      await this.importer(compte, choix, f, foyer, notes);
      await this.pousser(compte, user.status.rights.includes(Right.MANAGE_APPOINTMENTS), f, foyer, notes);
      const frais = await this.prisma.calendarAccount.findUniqueOrThrow({ where: { id } });
      await this.prisma.calendarAccount.update({
        where: { id },
        data: { lastSyncAt: this.clock.now(), lastError: null, lastErrorAt: null, journal: this.journal(frais, notes) },
      });
    } catch (e) {
      const frais = (await this.prisma.calendarAccount.findUnique({ where: { id } })) ?? compte;
      const nom = f?.nom ?? (compte.provider === CalendarProvider.GOOGLE ? 'Google' : compte.displayName);
      const message = e instanceof Error ? e.message : String(e);
      if (e instanceof AccesRefuse) {
        notes.push({ kind: 'ERREUR', text: `${nom} : ${message} Synchronisation en pause.` });
        await this.prisma.calendarAccount.update({
          where: { id },
          data: { isActive: false, lastError: message, lastErrorAt: this.clock.now(), journal: this.journal(frais, notes) },
        });
      } else {
        // Une panne passagère se répète tous les quarts d'heure : on ne la note qu'une fois.
        if (message !== frais.lastError) notes.push({ kind: 'ERREUR', text: `${nom} : ${message}` });
        await this.prisma.calendarAccount.update({
          where: { id },
          data: { lastError: message, lastErrorAt: this.clock.now(), journal: this.journal(frais, notes) },
        });
      }
      this.logger.warn(`Agenda ${id} : ${message}`);
    }
  }

  /** Vers le foyer : les créneaux des agendas choisis, en lecture seule. */
  private async importer(
    compte: Compte,
    agendas: AgendaEnregistre[],
    f: Fournisseur,
    foyer: Foyer,
    notes: Omit<EntreeJournal, 'at'>[],
  ): Promise<void> {
    const { de, a } = this.fenetreImport(foyer);
    const choisis = agendas.filter((x) => x.selected && x.id !== compte.pushCalendarId);
    const vus = new Map<string, { agenda: AgendaEnregistre; fois: Awaited<ReturnType<Fournisseur['fois']>>[number] }>();
    for (const agenda of choisis) {
      for (const fois of await f.fois(agenda.id, de, a)) {
        if (fois.annule || fois.libre) continue;
        vus.set(`${agenda.id}|${fois.cle}`, { agenda, fois });
      }
    }

    const connus = await this.prisma.externalEvent.findMany({
      where: { calendarAccountId: compte.id },
      select: {
        externalUid: true,
        appointment: {
          select: { id: true, title: true, location: true, startAt: true, endAt: true, isAllDay: true, visibility: true, deletedAt: true },
        },
      },
    });
    const parUid = new Map(connus.map((c) => [c.externalUid, c.appointment]));
    const maintenant = this.clock.now();
    const nouveaux = new Map<string, number>();

    for (const [uid, { agenda, fois }] of vus) {
      const cache = compte.busyOnly || fois.prive;
      const voulu = {
        title: cache ? OCCUPE : fois.titre.trim().slice(0, 160) || 'Sans titre',
        location: cache ? null : (fois.lieu?.slice(0, 200) ?? null),
        startAt: fois.debut,
        endAt: fois.fin,
        isAllDay: fois.journee,
        visibility: compte.defaultVisibility,
      };
      const rv = parUid.get(uid);
      if (rv && !rv.deletedAt) {
        const change =
          rv.title !== voulu.title ||
          rv.location !== voulu.location ||
          rv.startAt.getTime() !== voulu.startAt.getTime() ||
          rv.endAt.getTime() !== voulu.endAt.getTime() ||
          rv.isAllDay !== voulu.isAllDay ||
          rv.visibility !== voulu.visibility;
        if (change) await this.prisma.appointment.update({ where: { id: rv.id }, data: voulu });
        await this.prisma.externalEvent.update({
          where: { calendarAccountId_externalUid: { calendarAccountId: compte.id, externalUid: uid } },
          data: { lastSeenAt: maintenant, icalUid: fois.uid || null, webUrl: fois.lien },
        });
        continue;
      }
      await this.prisma.$transaction(async (tx) => {
        if (rv) await tx.externalEvent.delete({ where: { calendarAccountId_externalUid: { calendarAccountId: compte.id, externalUid: uid } } });
        const cree = await tx.appointment.create({
          data: {
            ...voulu,
            householdId: foyer.id,
            createdById: compte.userId,
            source: AppointmentSource.IMPORTED,
            calendarAccountId: compte.id,
            externalUid: uid,
            attendees: { create: [{ userId: compte.userId, response: AttendeeResponse.ACCEPTED }] },
          },
          select: { id: true },
        });
        await tx.externalEvent.create({
          data: {
            calendarAccountId: compte.id,
            externalUid: uid,
            appointmentId: cree.id,
            lastSeenAt: maintenant,
            icalUid: fois.uid || null,
            webUrl: fois.lien,
          },
        });
      });
      nouveaux.set(agenda.name, (nouveaux.get(agenda.name) ?? 0) + 1);
    }

    // Ce qui n'a pas été revu quitte le foyer : dans la fenêtre lue, ou
    // venu d'un agenda qu'on ne partage plus. Le passé plus ancien reste.
    const idsChoisis = new Set(choisis.map((x) => x.id));
    for (const c of connus) {
      if (vus.has(c.externalUid)) continue;
      const agendaId = c.externalUid.slice(0, Math.max(0, c.externalUid.indexOf('|')));
      const dansLaFenetre = c.appointment.endAt > de && c.appointment.startAt < a;
      if (!dansLaFenetre && idsChoisis.has(agendaId)) continue;
      await this.prisma.$transaction([
        this.prisma.externalEvent.delete({
          where: { calendarAccountId_externalUid: { calendarAccountId: compte.id, externalUid: c.externalUid } },
        }),
        this.prisma.appointment.updateMany({ where: { id: c.appointment.id, deletedAt: null }, data: { deletedAt: maintenant } }),
      ]);
    }

    for (const [nom, n] of nouveaux) {
      const quoi = n === 1 ? '1 événement' : `${n} événements`;
      notes.push({
        kind: 'IMPORTE',
        text: compte.busyOnly ? `${quoi} de « ${nom} » importé${n > 1 ? 's' : ''} en « ${OCCUPE} »` : `${quoi} de « ${nom} » importé${n > 1 ? 's' : ''}`,
      });
    }
  }

  /** Avec le foyer, dans les deux sens : l'agenda dédié. */
  private async pousser(
    compte: Compte,
    peutModifier: boolean,
    f: Fournisseur,
    foyer: Foyer,
    notes: Omit<EntreeJournal, 'at'>[],
  ): Promise<void> {
    if (!compte.pushEnabled) return;
    let agendaId = compte.pushCalendarId;
    if (!agendaId) {
      agendaId = await f.creerAgenda(foyer.name);
      await this.prisma.calendarAccount.update({ where: { id: compte.id }, data: { pushCalendarId: agendaId } });
      compte.pushCalendarId = agendaId;
      notes.push({ kind: 'RECU', text: `Agenda « ${foyer.name} » créé dans ${f.nom}` });
    }

    const { de, a } = this.fenetrePush(foyer);
    let distant: Ressource[];
    try {
      distant = await f.ressources(agendaId, new Date(de.getTime() - 30 * 86_400_000), new Date(a.getTime() + 30 * 86_400_000));
    } catch (e) {
      if (!(e instanceof Introuvable)) throw e;
      await this.prisma.$transaction([
        this.prisma.pushedEvent.deleteMany({ where: { calendarAccountId: compte.id } }),
        this.prisma.calendarAccount.update({
          where: { id: compte.id },
          data: { pushEnabled: false, pushCalendarId: null, pendingDeletions: [], deletionAnswer: null },
        }),
      ]);
      notes.push({
        kind: 'ERREUR',
        text: `L’agenda « ${foyer.name} » a disparu de ${f.nom} : l’envoi est coupé. Réactivez-le dans les réglages pour le recréer.`,
      });
      return;
    }

    const notes0 = await this.prisma.pushedEvent.findMany({ where: { calendarAccountId: compte.id } });
    const parDistant = new Map(notes0.map((p) => [p.remoteId, p]));
    const dejaLa = new Set(notes0.filter((p) => p.key && p.endAt >= de).map((p) => p.key as string));
    const lignes: EvenementDistant[] = distant
      .map((r) => {
        const p = parDistant.get(r.idDistant);
        return {
          titre: r.titre,
          lieu: r.lieu,
          debut: r.debut,
          fin: r.fin,
          journee: r.journee,
          prive: r.prive,
          idDistant: r.idDistant,
          cle: p?.key ?? null,
          etag: r.etag,
          repete: r.repete,
          modifie: !p || p.etag !== r.etag,
        };
      })
      .filter((e) => (e.fin > de && e.debut < a) || (e.cle !== null && dejaLa.has(e.cle)));
    const parId = new Map(lignes.map((e) => [e.idDistant, e]));

    const foyerRv = await this.rendezVousDuFoyer(compte, foyer, compte.pushScope);
    const reponse = (compte.deletionAnswer as Suppressions | null) ?? 'NORMALES';
    const r = rapprocher({
      foyer: foyerRv,
      distant: lignes,
      dejaLa,
      peutModifier,
      nomDistant: f.nom,
      prive: compte.pushVisibility === AppointmentVisibility.PRIVATE,
      suppressions: reponse,
    });

    const ecrits = new Set<string>();
    const noter = async (remoteId: string, key: string | null, etag: string | null, endAt: Date) => {
      ecrits.add(remoteId);
      await this.prisma.pushedEvent.upsert({
        where: { calendarAccountId_remoteId: { calendarAccountId: compte.id, remoteId } },
        create: { calendarAccountId: compte.id, remoteId, key, etag, endAt },
        update: { key, etag, endAt },
      });
    };
    let echecs = 0;
    for (const g of r.gestes) {
      try {
        switch (g.type) {
          case 'ecrire': {
            let fait;
            try {
              fait = await f.ecrire(agendaId, g.idDistant, g.rv);
            } catch (e) {
              if (!(e instanceof Introuvable) || !g.idDistant) throw e;
              fait = await f.ecrire(agendaId, null, g.rv);
            }
            await noter(fait.idDistant, g.rv.cle, fait.etag, g.rv.fin);
            break;
          }
          case 'effacer':
            await f.effacer(agendaId, g.idDistant, parId.get(g.idDistant)?.etag ?? null);
            await this.prisma.pushedEvent.deleteMany({ where: { calendarAccountId: compte.id, remoteId: g.idDistant } });
            break;
          case 'garder':
            await noter(g.e.idDistant, g.e.cle, g.e.etag, g.e.fin);
            break;
          case 'creer': {
            const cree = await this.prisma.$transaction(async (tx) => {
              const rv = await tx.appointment.create({
                data: {
                  householdId: foyer.id,
                  createdById: compte.userId,
                  title: g.champs.titre.slice(0, 160),
                  location: g.champs.lieu?.slice(0, 200) ?? null,
                  startAt: g.champs.debut,
                  endAt: g.champs.fin,
                  isAllDay: g.champs.journee,
                  visibility: g.champs.prive ? AppointmentVisibility.PRIVATE : AppointmentVisibility.HOUSEHOLD,
                  attendees: { create: [{ userId: compte.userId, response: AttendeeResponse.ACCEPTED }] },
                },
                select: { id: true, title: true },
              });
              await tx.activityLog.create({
                data: {
                  householdId: foyer.id,
                  actorId: compte.userId,
                  verb: ActivityVerb.APPOINTMENT_CREATED,
                  subjectType: 'APPOINTMENT',
                  subjectId: rv.id,
                  summary: `a ajouté « ${rv.title} » depuis ${f.nom}`,
                },
              });
              return rv;
            });
            await noter(g.idDistant, cree.id, parId.get(g.idDistant)?.etag ?? null, g.champs.fin);
            break;
          }
          case 'modifier':
            await this.prisma.appointment.updateMany({
              where: { id: g.cle, householdId: foyer.id, source: AppointmentSource.LOCAL, deletedAt: null },
              data: {
                title: g.champs.titre.slice(0, 160),
                location: g.champs.lieu?.slice(0, 200) ?? null,
                startAt: g.champs.debut,
                endAt: g.champs.fin,
                isAllDay: g.champs.journee,
                visibility: g.champs.prive ? AppointmentVisibility.PRIVATE : AppointmentVisibility.HOUSEHOLD,
              },
            });
            await noter(g.idDistant, g.cle, parId.get(g.idDistant)?.etag ?? null, g.champs.fin);
            break;
          case 'supprimer':
            await this.prisma.appointment.updateMany({
              where: { id: g.rv.cle, householdId: foyer.id, source: AppointmentSource.LOCAL, deletedAt: null },
              data: { deletedAt: this.clock.now() },
            });
            await this.prisma.pushedEvent.deleteMany({ where: { calendarAccountId: compte.id, key: g.rv.cle } });
            break;
        }
      } catch (e) {
        if (e instanceof AccesRefuse) throw e;
        // Changé là-bas entre-temps : le passage suivant reprendra.
        if (!(e instanceof Conflit)) {
          echecs++;
          this.logger.warn(`Agenda ${compte.id}, ${g.type} : ${e instanceof Error ? e.message : String(e)}`);
        }
      }
    }

    // Les notes d'événements qui ne sont plus là-bas, hors suppressions en attente.
    const attente = new Set(r.suppressionsEnAttente.map((x) => x.cle));
    const presents = new Set(distant.map((x) => x.idDistant));
    const bornes = new Date(de.getTime() - 30 * 86_400_000);
    const perimees = notes0
      .filter((p) => !presents.has(p.remoteId) && !ecrits.has(p.remoteId) && p.endAt >= bornes && !(p.key && attente.has(p.key)))
      .map((p) => p.remoteId);
    if (perimees.length > 0) {
      await this.prisma.pushedEvent.deleteMany({ where: { calendarAccountId: compte.id, remoteId: { in: perimees } } });
    }

    const avant = (compte.pendingDeletions as unknown as unknown[]).length;
    await this.prisma.calendarAccount.update({
      where: { id: compte.id },
      data: {
        pendingDeletions: r.suppressionsEnAttente.map((x) => ({ key: x.cle, title: x.titre })),
        deletionAnswer: null,
      },
    });
    if (r.suppressionsEnAttente.length > 0 && avant === 0) {
      notes.push({
        kind: 'ATTENTION',
        text: `${r.suppressionsEnAttente.length} rendez-vous ont disparu d’un coup de « ${foyer.name} », dans ${f.nom}. Rien n’a bougé au foyer : à vous de dire s’il faut les supprimer.`,
      });
    }
    notes.push(...r.notes.map((n: Note) => ({ kind: n.sorte, text: n.texte })));
    if (echecs > 0) {
      notes.push({ kind: 'ERREUR', text: `${echecs} changement${echecs > 1 ? 's' : ''} non transmis à ${f.nom} : nouvel essai au prochain passage.` });
    }
  }

  /** Les rendez-vous du foyer qui vont dans l'agenda dédié, tels qu'ils doivent y être. */
  private async rendezVousDuFoyer(compte: Compte, foyer: Foyer, portee: PushScope): Promise<RendezVousFoyer[]> {
    const { de, a } = this.fenetrePush(foyer);
    const jour = (d: Date) => DateTime.fromJSDate(d, { zone: foyer.timezone }).toISODate() as LocalDate;
    const instances = await this.appointments.list(foyer.id, compte.userId, jour(de), jour(new Date(a.getTime() - 1)));
    // Ce que ce compte a importé y est déjà, à sa place d'origine.
    const importesIci = new Set(
      (
        await this.prisma.appointment.findMany({
          where: { calendarAccountId: compte.id, deletedAt: null },
          select: { id: true },
        })
      ).map((x) => x.id),
    );
    return instances
      .filter((i) => !importesIci.has(i.appointmentId))
      .filter((i) => portee === PushScope.ALL || i.attendees.some((x) => x.id === compte.userId))
      .filter((i) => i.endAt > de && i.startAt < a)
      .map((i) => {
        const importe = i.source === AppointmentSource.IMPORTED;
        const qui = i.attendees.map((x) => x.firstName).join(', ');
        return {
          cle: i.isRecurring ? `${i.appointmentId}@${i.startAt.toISOString()}` : i.appointmentId,
          titre: importe && qui ? `${i.title} — ${qui}` : i.title,
          lieu: i.location,
          debut: i.startAt,
          fin: i.endAt,
          journee: i.isAllDay,
          prive: i.visibility === AppointmentVisibility.PRIVATE,
          importe,
          serie: i.isRecurring,
        };
      });
  }

  // ── Outils ────────────────────────────────────────────────────────

  private fenetreImport(foyer: Foyer) {
    const jour = DateTime.fromJSDate(this.clock.now(), { zone: foyer.timezone }).startOf('day');
    return { de: jour.minus({ days: JOURS_PASSES }).toJSDate(), a: jour.plus({ days: JOURS }).toJSDate() };
  }

  private fenetrePush(foyer: Foyer) {
    const jour = DateTime.fromJSDate(this.clock.now(), { zone: foyer.timezone }).startOf('day');
    return { de: jour.toJSDate(), a: jour.plus({ days: JOURS }).toJSDate() };
  }

  private async foyer(): Promise<Foyer> {
    const f = await this.households.current();
    return { id: f.id, name: f.name, timezone: f.timezone };
  }

  private async exiger(userId: string, id: string): Promise<Compte> {
    const c = await this.prisma.calendarAccount.findFirst({ where: { id, userId, deletedAt: null } });
    // L'agenda d'un autre n'existe pas, pour soi.
    if (!c) throw AppException.notFound('Cet agenda n’existe pas.');
    return c;
  }

  private secret(): string {
    return this.config.getOrThrow<string>('MH_ENCRYPTION_KEY');
  }

  private chiffrer(valeur: Identifiants | ClientOAuth): Uint8Array<ArrayBuffer> {
    return new Uint8Array(chiffrer(this.secret(), valeur));
  }

  private identifiants(c: Compte): Identifiants {
    return dechiffrer<Identifiants>(this.secret(), c.credentials);
  }

  private async fournisseur(c: Compte, foyer: Foyer): Promise<Fournisseur> {
    let ids: Identifiants;
    try {
      ids = this.identifiants(c);
    } catch {
      throw new AccesRefuse('Identifiants illisibles : la clé de chiffrement du serveur a changé. Reliez l’agenda.');
    }
    if (ids.kind === 'caldav') {
      return new ClientCalDav({
        utilisateur: ids.username,
        motDePasse: ids.password,
        home: c.homeUrl ?? ids.server,
        nom: c.displayName,
        fuseau: foyer.timezone,
      });
    }
    const client = await this.clientGoogle();
    if (!client) throw new AccesRefuse('Google n’est plus configuré sur ce serveur.');
    return new ClientGoogle({
      adresses: this.adressesGoogle(),
      client: client.client,
      jetons: ids,
      fuseau: foyer.timezone,
      renouvele: async (j) => {
        await this.prisma.calendarAccount.update({
          where: { id: c.id },
          data: { credentials: this.chiffrer({ kind: 'google', ...j }) },
        });
      },
    });
  }

  private journal(c: { journal: Prisma.JsonValue }, notes: Omit<EntreeJournal, 'at'>[]): Prisma.InputJsonValue {
    const at = this.clock.now().toISOString();
    const avant = (c.journal as unknown as EntreeJournal[]) ?? [];
    return [...notes.map((n) => ({ ...n, at })).reverse(), ...avant].slice(0, JOURNAL_MAX) as unknown as Prisma.InputJsonValue;
  }
}

/**
 * La liste des agendas du compte, relue chez le fournisseur, en gardant
 * les choix faits. Un agenda nouveau n'est pas partagé d'office ; au
 * premier passage, seul l'agenda principal l'est. L'agenda dédié n'y
 * figure pas : il ne s'importe pas.
 */
export function fusionner(avant: AgendaEnregistre[], agendas: AgendaDuCompte[], dedie: string | null): AgendaEnregistre[] {
  const choix = new Map(avant.map((x) => [x.id, x.selected]));
  return agendas
    .filter((x) => x.id !== dedie)
    .map((x) => ({
      id: x.id,
      name: x.nom,
      color: x.couleur,
      selected: choix.get(x.id) ?? (avant.length === 0 && x.principal),
    }));
}

function nomDuService(serveur: string): string {
  const hote = (() => {
    try {
      return new URL(serveur).hostname;
    } catch {
      return serveur;
    }
  })();
  if (/icloud\.com$/i.test(hote)) return 'iCloud';
  if (/fastmail/i.test(hote)) return 'Fastmail';
  return /nextcloud|cloud/i.test(hote) ? 'Nextcloud' : hote;
}
