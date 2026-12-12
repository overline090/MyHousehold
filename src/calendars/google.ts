import { createHash, randomBytes } from 'node:crypto';
import { DateTime } from 'luxon';
import {
  AccesRefuse,
  type AgendaDuCompte,
  Conflit,
  type Fois,
  type Fournisseur,
  Introuvable,
  type Recuperer,
  type Ressource,
} from './fournisseur';
import { lienWeb } from './ical';
import type { Champs } from './rapprochement';

/**
 * Google Agenda, par son API REST et OAuth 2.0 (code + PKCE).
 *
 * Deux autorisations seulement : lire les agendas (pour « occupé »), et
 * créer un agenda à MyHousehold et le gérer (`calendar.app.created`) —
 * jamais écrire dans les autres.
 */

export const SCOPES = [
  'https://www.googleapis.com/auth/calendar.readonly',
  'https://www.googleapis.com/auth/calendar.app.created',
];

export interface AdressesGoogle {
  autorisation: string;
  jeton: string;
  api: string;
}

/** Les adresses de Google ; une seule base les remplace toutes, pour les tests. */
export function adressesGoogle(base?: string): AdressesGoogle {
  if (base) {
    const b = base.replace(/\/+$/, '');
    return { autorisation: `${b}/o/oauth2/v2/auth`, jeton: `${b}/token`, api: `${b}/calendar/v3` };
  }
  return {
    autorisation: 'https://accounts.google.com/o/oauth2/v2/auth',
    jeton: 'https://oauth2.googleapis.com/token',
    api: 'https://www.googleapis.com/calendar/v3',
  };
}

export interface ClientOAuth {
  clientId: string;
  clientSecret: string;
}

export interface JetonsGoogle {
  refreshToken: string;
  accessToken?: string;
  /** En millisecondes. */
  expiresAt?: number;
}

export function pkce(): { verificateur: string; defi: string } {
  const verificateur = randomBytes(48).toString('base64url');
  const defi = createHash('sha256').update(verificateur).digest('base64url');
  return { verificateur, defi };
}

export function adresseDAutorisation(
  adresses: AdressesGoogle,
  clientId: string,
  retour: string,
  etat: string,
  defi: string,
): string {
  const p = new URLSearchParams({
    client_id: clientId,
    redirect_uri: retour,
    response_type: 'code',
    scope: SCOPES.join(' '),
    access_type: 'offline',
    // Sans « consent », Google ne redonne pas de jeton de rafraîchissement
    // à qui a déjà autorisé l'application une fois.
    prompt: 'consent',
    state: etat,
    code_challenge: defi,
    code_challenge_method: 'S256',
  });
  return `${adresses.autorisation}?${p.toString()}`;
}

async function demanderJeton(
  adresses: AdressesGoogle,
  corps: Record<string, string>,
  recuperer: Recuperer,
): Promise<{ access_token: string; expires_in: number; refresh_token?: string; scope?: string }> {
  let r: Response;
  try {
    r = await recuperer(adresses.jeton, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(corps).toString(),
      signal: AbortSignal.timeout(30_000),
    });
  } catch (e) {
    throw new Error(`Google injoignable : ${e instanceof Error ? e.message : String(e)}`);
  }
  const json = (await r.json().catch(() => ({}))) as Record<string, unknown>;
  if (!r.ok) {
    const erreur = typeof json.error === 'string' ? json.error : String(r.status);
    if (erreur === 'invalid_grant' || erreur === 'unauthorized_client' || erreur === 'invalid_client') {
      throw new AccesRefuse(`Google refuse l’accès (${erreur}).`);
    }
    throw new Error(`Google : ${erreur}`);
  }
  return json as never;
}

export async function echangerCode(
  adresses: AdressesGoogle,
  client: ClientOAuth,
  code: string,
  retour: string,
  verificateur: string,
  recuperer: Recuperer = fetch,
): Promise<JetonsGoogle> {
  const j = await demanderJeton(
    adresses,
    {
      grant_type: 'authorization_code',
      code,
      redirect_uri: retour,
      client_id: client.clientId,
      client_secret: client.clientSecret,
      code_verifier: verificateur,
    },
    recuperer,
  );
  if (!j.refresh_token) {
    throw new Error('Google n’a pas donné d’accès durable. Recommencez la liaison.');
  }
  const accordes = (j.scope ?? SCOPES.join(' ')).split(' ');
  if (!SCOPES.every((s) => accordes.includes(s))) {
    throw new Error('Il faut cocher les deux autorisations demandées chez Google.');
  }
  return { refreshToken: j.refresh_token, accessToken: j.access_token, expiresAt: Date.now() + j.expires_in * 1000 };
}

interface EvenementGoogle {
  id: string;
  etag?: string;
  status?: string;
  summary?: string;
  location?: string;
  visibility?: string;
  transparency?: string;
  start?: { date?: string; dateTime?: string };
  end?: { date?: string; dateTime?: string };
  recurrence?: string[];
  recurringEventId?: string;
  iCalUID?: string;
  htmlLink?: string;
  attendees?: { self?: boolean; responseStatus?: string }[];
}

export interface OptionsGoogle {
  adresses: AdressesGoogle;
  client: ClientOAuth;
  jetons: JetonsGoogle;
  fuseau: string;
  /** Appelé quand le jeton d'accès est renouvelé, pour l'enregistrer. */
  renouvele?: (jetons: JetonsGoogle) => Promise<void>;
  recuperer?: Recuperer;
}

export class ClientGoogle implements Fournisseur {
  readonly nom = 'Google';
  private readonly recuperer: Recuperer;

  constructor(private readonly o: OptionsGoogle) {
    this.recuperer = o.recuperer ?? fetch;
  }

  private async jeton(forcer = false): Promise<string> {
    const j = this.o.jetons;
    if (!forcer && j.accessToken && (j.expiresAt ?? 0) > Date.now() + 60_000) return j.accessToken;
    const r = await demanderJeton(
      this.o.adresses,
      {
        grant_type: 'refresh_token',
        refresh_token: j.refreshToken,
        client_id: this.o.client.clientId,
        client_secret: this.o.client.clientSecret,
      },
      this.recuperer,
    );
    j.accessToken = r.access_token;
    j.expiresAt = Date.now() + r.expires_in * 1000;
    if (r.refresh_token) j.refreshToken = r.refresh_token;
    await this.o.renouvele?.(j);
    return j.accessToken;
  }

  private async api<T>(methode: string, chemin: string, corps?: unknown): Promise<T | null> {
    for (let essai = 0; essai < 2; essai++) {
      let r: Response;
      try {
        r = await this.recuperer(`${this.o.adresses.api}${chemin}`, {
          method: methode,
          headers: {
            authorization: `Bearer ${await this.jeton(essai > 0)}`,
            ...(corps ? { 'content-type': 'application/json' } : {}),
          },
          body: corps ? JSON.stringify(corps) : undefined,
          signal: AbortSignal.timeout(30_000),
        });
      } catch (e) {
        if (e instanceof AccesRefuse) throw e;
        throw new Error(`Google injoignable : ${e instanceof Error ? e.message : String(e)}`);
      }
      if (r.status === 401 && essai === 0) continue;
      if (r.status === 204) return null;
      const json = (await r.json().catch(() => null)) as Record<string, unknown> | null;
      if (r.ok) return json as T;
      const raison = JSON.stringify(json?.error ?? '');
      if (r.status === 401) throw new AccesRefuse('Google refuse l’accès.');
      if (r.status === 403 && !/rateLimit|quota|usageLimits/i.test(raison)) {
        throw new AccesRefuse('Google refuse l’accès à cet agenda.');
      }
      if (r.status === 404 || r.status === 410) throw new Introuvable(chemin);
      if (r.status === 412) throw new Conflit(chemin);
      throw new Error(`Google : ${r.status}`);
    }
    throw new AccesRefuse('Google refuse l’accès.');
  }

  async agendas(): Promise<AgendaDuCompte[]> {
    const sortie: AgendaDuCompte[] = [];
    let page: string | undefined;
    do {
      const r = await this.api<{
        items?: { id: string; summary?: string; summaryOverride?: string; backgroundColor?: string; primary?: boolean; accessRole?: string }[];
        nextPageToken?: string;
      }>('GET', `/users/me/calendarList?maxResults=250${page ? `&pageToken=${encodeURIComponent(page)}` : ''}`);
      for (const c of r?.items ?? []) {
        sortie.push({
          id: c.id,
          nom: c.summaryOverride || c.summary || c.id,
          couleur: c.backgroundColor ?? null,
          principal: c.primary === true,
          ecriture: c.accessRole === 'owner' || c.accessRole === 'writer',
        });
      }
      page = r?.nextPageToken;
    } while (page);
    return sortie;
  }

  private async evenements(agendaId: string, de: Date, a: Date, deroules: boolean): Promise<EvenementGoogle[]> {
    const sortie: EvenementGoogle[] = [];
    let page: string | undefined;
    do {
      const p = new URLSearchParams({
        timeMin: de.toISOString(),
        timeMax: a.toISOString(),
        singleEvents: String(deroules),
        maxResults: '2500',
      });
      if (page) p.set('pageToken', page);
      const r = await this.api<{ items?: EvenementGoogle[]; nextPageToken?: string }>(
        'GET',
        `/calendars/${encodeURIComponent(agendaId)}/events?${p.toString()}`,
      );
      sortie.push(...(r?.items ?? []));
      page = r?.nextPageToken;
    } while (page);
    return sortie.filter((e) => e.status !== 'cancelled' && e.start);
  }

  private moment(m: { date?: string; dateTime?: string } | undefined): Date | null {
    if (!m) return null;
    if (m.date) return DateTime.fromISO(m.date, { zone: this.o.fuseau }).toJSDate();
    if (m.dateTime) return new Date(m.dateTime);
    return null;
  }

  private lire(e: EvenementGoogle) {
    const debut = this.moment(e.start) ?? new Date(0);
    const fin = this.moment(e.end) ?? debut;
    const decline = e.attendees?.some((x) => x.self && x.responseStatus === 'declined') ?? false;
    return {
      uid: e.iCalUID ?? e.id,
      titre: e.summary ?? '',
      lieu: e.location?.trim() || null,
      debut,
      fin: fin < debut ? debut : fin,
      journee: Boolean(e.start?.date),
      prive: e.visibility === 'private' || e.visibility === 'confidential',
      libre: e.transparency === 'transparent' || decline,
      annule: false,
      repete: Boolean(e.recurrence?.length) || Boolean(e.recurringEventId),
      lien: lienWeb(e.htmlLink),
    };
  }

  async fois(agendaId: string, de: Date, a: Date): Promise<Fois[]> {
    return (await this.evenements(agendaId, de, a, true)).map((e) => ({ ...this.lire(e), cle: e.id }));
  }

  async ressources(agendaId: string, de: Date, a: Date): Promise<Ressource[]> {
    return (await this.evenements(agendaId, de, a, false)).map((e) => ({
      ...this.lire(e),
      idDistant: e.id,
      etag: e.etag ?? null,
    }));
  }

  async creerAgenda(nom: string): Promise<string> {
    const r = await this.api<{ id: string }>('POST', '/calendars', { summary: nom, timeZone: this.o.fuseau });
    if (!r?.id) throw new Error('Google n’a pas créé l’agenda.');
    return r.id;
  }

  async supprimerAgenda(agendaId: string): Promise<void> {
    try {
      await this.api('DELETE', `/calendars/${encodeURIComponent(agendaId)}`);
    } catch (e) {
      if (!(e instanceof Introuvable)) throw e;
    }
  }

  private corps(champs: Champs) {
    const jour = (d: Date) => DateTime.fromJSDate(d, { zone: this.o.fuseau }).toISODate();
    const finJournee = champs.fin > champs.debut ? champs.fin : DateTime.fromJSDate(champs.debut, { zone: this.o.fuseau }).plus({ days: 1 }).toJSDate();
    return {
      summary: champs.titre,
      location: champs.lieu ?? '',
      visibility: champs.prive ? 'private' : 'default',
      start: champs.journee ? { date: jour(champs.debut) } : { dateTime: champs.debut.toISOString() },
      end: champs.journee ? { date: jour(finJournee) } : { dateTime: champs.fin.toISOString() },
    };
  }

  async ecrire(agendaId: string, idDistant: string | null, champs: Champs) {
    const base = `/calendars/${encodeURIComponent(agendaId)}/events`;
    const r = idDistant
      ? await this.api<EvenementGoogle>('PUT', `${base}/${encodeURIComponent(idDistant)}`, this.corps(champs))
      : await this.api<EvenementGoogle>('POST', base, this.corps(champs));
    if (!r?.id) throw new Error('Google n’a pas enregistré l’événement.');
    return { idDistant: r.id, etag: r.etag ?? null };
  }

  async effacer(agendaId: string, idDistant: string): Promise<void> {
    try {
      await this.api('DELETE', `/calendars/${encodeURIComponent(agendaId)}/events/${encodeURIComponent(idDistant)}`);
    } catch (e) {
      if (!(e instanceof Introuvable)) throw e;
    }
  }
}
