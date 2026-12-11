import { Injectable } from '@nestjs/common';
import { HealthProfile, Prisma, Right } from '@prisma/client';
import { DateTime } from 'luxon';
import { AuthenticatedUser } from '../auth/jwt.strategy';
import { ClockService } from '../common/clock/clock.service';
import { AppException } from '../common/errors/app.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../common/prisma/prisma.service';
import { ageLe, estMineur, objectifDuJour, poidsMinimum, prevuCeJour } from './calculs';
import {
  CreateDrinkDto,
  CreateHeightDto,
  CreateReminderDto,
  CreateWeighingDto,
  PeriodQuery,
  UpdateChildDto,
  UpdateDrinkDto,
  UpdateHeightDto,
  UpdateProfileDto,
  UpdateReminderDto,
  UpdateWeighingDto,
} from './dto/sante.dto';

const DRINK = {
  id: true,
  at: true,
  ml: true,
  updatedAt: true,
} satisfies Prisma.HealthDrinkSelect;
const WEIGHING = {
  id: true,
  at: true,
  kg: true,
  waistCm: true,
  source: true,
  updatedAt: true,
} satisfies Prisma.HealthWeighingSelect;
const HEIGHT = {
  id: true,
  at: true,
  cm: true,
  updatedAt: true,
} satisfies Prisma.HealthHeightSelect;
const REMINDER = {
  id: true,
  name: true,
  days: true,
  times: true,
  sameTime: true,
  active: true,
  position: true,
  updatedAt: true,
} satisfies Prisma.HealthSportReminderSelect;

/** Les réglages de quelqu'un qui n'a encore rien réglé. */
const DEFAUTS = {
  waterReference: null,
  waterGoalMl: null,
  sportBoost: true,
  waterReminders: false,
  dayStart: 480,
  dayEnd: 1260,
  reminderEvery: 90,
  heightCm: null,
  heightTracking: false,
  targetKg: null,
  pace: 'DOUX',
  sporty: false,
  shareDrinks: false,
  shareWeight: false,
  shareSport: false,
  followers: [] as string[],
  childDrinks: false,
  childSport: false,
  childWeight: false,
};

type Profil = Omit<HealthProfile, 'userId' | 'updatedAt'>;

interface Personne {
  id: string;
  firstName: string;
  lastName: string;
  birthDate: Date | null;
  /** HOMME | FEMME, déclaré dans Mon compte. */
  sex: string | null;
  /** La taille du compte : c'est elle qui compte, plus celle du profil Santé. */
  heightCm: number | null;
}

/**
 * Le plugin Santé : boire, poids, rappels de sport. Chacun ne lit et
 * n'écrit que ses propres données ; les autres n'en voient que ce qu'il a
 * partagé avec le foyer, et un enfant, ce que ses adultes suivent.
 */
@Injectable()
export class SanteService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: ClockService,
  ) {}

  // ── Le jour, l'âge ───────────────────────────────────────────────

  private async fuseau(): Promise<string> {
    const foyer = await this.prisma.household.findFirst({
      where: { deletedAt: null },
      select: { timezone: true },
    });
    return foyer?.timezone ?? 'Europe/Paris';
  }

  private async aujourdhui(): Promise<DateTime> {
    return DateTime.fromJSDate(this.clock.now()).setZone(await this.fuseau());
  }

  private age(p: { birthDate: Date | null }, jour: DateTime): number | null {
    return ageLe(
      p.birthDate ? p.birthDate.toISOString().slice(0, 10) : null,
      jour.toISODate()!,
    );
  }

  private async profilDe(userId: string): Promise<Profil> {
    const p = await this.prisma.healthProfile.findUnique({ where: { userId } });
    if (!p) return { ...DEFAUTS };
    const { userId: _u, updatedAt: _d, ...reste } = p;
    return reste;
  }

  private async personne(id: string): Promise<Personne> {
    const u = await this.prisma.user.findFirst({
      where: { id, deletedAt: null },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        birthDate: true,
        sex: true,
        heightCm: true,
      },
    });
    if (!u) throw AppException.notFound('Membre introuvable.');
    return u;
  }

  // ── Mon profil ───────────────────────────────────────────────────

  async profile(user: AuthenticatedUser) {
    const [moi, profil, jour] = await Promise.all([
      this.personne(user.id),
      this.profilDe(user.id),
      this.aujourdhui(),
    ]);
    const age = this.age(moi, jour);
    const mineur = estMineur(age);
    const { followers, childDrinks, childSport, childWeight, ...reglages } = profil;
    reglages.heightCm = moi.heightCm;
    const suivants = followers.length
      ? await this.prisma.user.findMany({
          where: { id: { in: followers }, deletedAt: null },
          select: { id: true, firstName: true, lastName: true },
        })
      : [];
    return {
      ...reglages,
      // Avant 18 ans : ni objectif de poids ni IMC d'adulte.
      targetKg: mineur ? null : reglages.targetKg,
      sex: moi.sex,
      age,
      minor: mineur,
      // Ce que ses adultes voient, pour qu'un enfant le sache.
      followedBy: mineur
        ? {
            followers: suivants,
            drinks: childDrinks,
            sport: childSport,
            weight: childWeight,
          }
        : null,
    };
  }

  async updateProfile(user: AuthenticatedUser, dto: UpdateProfileDto) {
    const [moi, actuel, jour] = await Promise.all([
      this.personne(user.id),
      this.profilDe(user.id),
      this.aujourdhui(),
    ]);
    const mineur = estMineur(this.age(moi, jour));
    // Les champs absents de la requête restent ceux d'avant.
    const defini = Object.fromEntries(
      Object.entries(dto).filter(([, v]) => v !== undefined),
    ) as UpdateProfileDto;
    const suivant = { ...actuel, heightCm: moi.heightCm, ...defini };
    if (
      (dto.dayStart !== undefined || dto.dayEnd !== undefined) &&
      suivant.dayEnd <= suivant.dayStart
    ) {
      throw AppException.badRequest(
        ErrorCode.VALIDATION_FAILED,
        'La journée doit finir après avoir commencé.',
      );
    }
    if (dto.targetKg !== undefined && dto.targetKg !== null) {
      if (mineur) {
        throw AppException.badRequest(
          ErrorCode.FIELD_NOT_APPLICABLE,
          'Pas d’objectif de poids avant 18 ans.',
        );
      }
      if (suivant.heightCm && dto.targetKg < poidsMinimum(suivant.heightCm)) {
        throw AppException.badRequest(
          ErrorCode.VALIDATION_FAILED,
          'Un poids visé sous un IMC de 18,5 n’est pas proposé.',
          { minimum: poidsMinimum(suivant.heightCm) },
        );
      }
    }
    if (defini.heightTracking && (!moi.sex || !suivant.heightCm)) {
      throw AppException.badRequest(
        ErrorCode.VALIDATION_FAILED,
        'Pour suivre votre taille, indiquez d’abord votre sexe et votre taille dans Mon compte.',
      );
    }
    // La taille vit dans le profil du compte : Santé la lit et l'écrit là.
    const { heightCm, ...data } = defini;
    if (heightCm !== undefined) {
      await this.prisma.user.update({ where: { id: user.id }, data: { heightCm } });
    }
    await this.prisma.healthProfile.upsert({
      where: { userId: user.id },
      create: { userId: user.id, ...data },
      update: data,
    });
    return this.profile(user);
  }

  // ── Boire ─────────────────────────────────────────────────────────

  private periode(q: PeriodQuery, joursParDefaut: number): { gte: Date; lte: Date } {
    const lte = q.to ? new Date(q.to) : this.clock.in(86_400);
    const gte = q.from
      ? new Date(q.from)
      : new Date(lte.getTime() - joursParDefaut * 86_400_000);
    return { gte, lte };
  }

  drinks(userId: string, q: PeriodQuery) {
    return this.prisma.healthDrink.findMany({
      where: { userId, deletedAt: null, at: this.periode(q, 8) },
      select: DRINK,
      orderBy: { at: 'asc' },
    });
  }

  /** Un ajout rejoué (le téléphone n'a pas eu la réponse) rend celui qui existe déjà. */
  private async dejaLa<T>(
    id: string | undefined,
    trouver: (id: string) => Promise<{ userId: string; r: T } | null>,
    userId: string,
  ) {
    if (!id) return null;
    const x = await trouver(id);
    if (!x) return null;
    if (x.userId !== userId)
      throw AppException.conflict(
        ErrorCode.VALIDATION_FAILED,
        'Identifiant déjà utilisé.',
      );
    return x.r;
  }

  async createDrink(userId: string, dto: CreateDrinkDto) {
    const existe = await this.dejaLa(
      dto.id,
      async (id) => {
        const d = await this.prisma.healthDrink.findUnique({
          where: { id },
          select: { ...DRINK, userId: true },
        });
        return d ? { userId: d.userId, r: d } : null;
      },
      userId,
    );
    if (existe) return existe;
    return this.prisma.healthDrink.create({
      data: { id: dto.id, userId, at: new Date(dto.at), ml: dto.ml },
      select: DRINK,
    });
  }

  async updateDrink(userId: string, id: string, dto: UpdateDrinkDto) {
    await this.mien('healthDrink', userId, id);
    return this.prisma.healthDrink.update({
      where: { id },
      data: { ...dto, at: dto.at ? new Date(dto.at) : undefined },
      select: DRINK,
    });
  }

  async deleteDrink(userId: string, id: string) {
    await this.mien('healthDrink', userId, id);
    await this.prisma.healthDrink.update({
      where: { id },
      data: { deletedAt: this.clock.now() },
    });
  }

  private async mien(
    table: 'healthDrink' | 'healthWeighing' | 'healthSportReminder' | 'healthHeight',
    userId: string,
    id: string,
  ) {
    const ou = { where: { id }, select: { userId: true, deletedAt: true } };
    const x =
      table === 'healthDrink'
        ? await this.prisma.healthDrink.findUnique(ou)
        : table === 'healthWeighing'
          ? await this.prisma.healthWeighing.findUnique(ou)
          : table === 'healthHeight'
            ? await this.prisma.healthHeight.findUnique(ou)
            : await this.prisma.healthSportReminder.findUnique(ou);
    if (!x || x.userId !== userId || x.deletedAt)
      throw AppException.notFound('Introuvable.');
  }

  // ── Poids ─────────────────────────────────────────────────────────

  weighings(userId: string, q: PeriodQuery) {
    return this.prisma.healthWeighing.findMany({
      where: { userId, deletedAt: null, at: this.periode(q, 400) },
      select: WEIGHING,
      orderBy: { at: 'asc' },
    });
  }

  async createWeighing(userId: string, dto: CreateWeighingDto) {
    const existe = await this.dejaLa(
      dto.id,
      async (id) => {
        const d = await this.prisma.healthWeighing.findUnique({
          where: { id },
          select: { ...WEIGHING, userId: true },
        });
        return d ? { userId: d.userId, r: d } : null;
      },
      userId,
    );
    if (existe) return existe;
    return this.prisma.healthWeighing.create({
      data: {
        id: dto.id,
        userId,
        at: new Date(dto.at),
        kg: dto.kg,
        waistCm: dto.waistCm ?? null,
        source: dto.source ?? 'MANUEL',
      },
      select: WEIGHING,
    });
  }

  async updateWeighing(userId: string, id: string, dto: UpdateWeighingDto) {
    await this.mien('healthWeighing', userId, id);
    return this.prisma.healthWeighing.update({
      where: { id },
      data: { ...dto, at: dto.at ? new Date(dto.at) : undefined },
      select: WEIGHING,
    });
  }

  async deleteWeighing(userId: string, id: string) {
    await this.mien('healthWeighing', userId, id);
    await this.prisma.healthWeighing.update({
      where: { id },
      data: { deletedAt: this.clock.now() },
    });
  }

  // ── Taille ────────────────────────────────────────────────────────

  heights(userId: string) {
    return this.prisma.healthHeight.findMany({
      where: { userId, deletedAt: null },
      select: HEIGHT,
      orderBy: { at: 'asc' },
    });
  }

  /** La dernière mesure devient la taille du compte, celle de l'IMC. */
  private async tailleSelonMesures(userId: string) {
    const derniere = await this.prisma.healthHeight.findFirst({
      where: { userId, deletedAt: null },
      orderBy: { at: 'desc' },
      select: { cm: true },
    });
    if (derniere) {
      await this.prisma.user.update({
        where: { id: userId },
        data: { heightCm: Math.round(derniere.cm) },
      });
    }
  }

  async createHeight(userId: string, dto: CreateHeightDto) {
    const existe = await this.dejaLa(
      dto.id,
      async (id) => {
        const d = await this.prisma.healthHeight.findUnique({
          where: { id },
          select: { ...HEIGHT, userId: true },
        });
        return d ? { userId: d.userId, r: d } : null;
      },
      userId,
    );
    if (existe) return existe;
    const cree = await this.prisma.healthHeight.create({
      data: { id: dto.id, userId, at: new Date(dto.at), cm: dto.cm },
      select: HEIGHT,
    });
    await this.tailleSelonMesures(userId);
    return cree;
  }

  async updateHeight(userId: string, id: string, dto: UpdateHeightDto) {
    await this.mien('healthHeight', userId, id);
    const r = await this.prisma.healthHeight.update({
      where: { id },
      data: { cm: dto.cm, at: dto.at ? new Date(dto.at) : undefined },
      select: HEIGHT,
    });
    await this.tailleSelonMesures(userId);
    return r;
  }

  async deleteHeight(userId: string, id: string) {
    await this.mien('healthHeight', userId, id);
    await this.prisma.healthHeight.update({
      where: { id },
      data: { deletedAt: this.clock.now() },
    });
    await this.tailleSelonMesures(userId);
  }

  // ── Rappels de sport ──────────────────────────────────────────────

  reminders(userId: string) {
    return this.prisma.healthSportReminder.findMany({
      where: { userId, deletedAt: null },
      select: REMINDER,
      orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
    });
  }

  async createReminder(userId: string, dto: CreateReminderDto) {
    const existe = await this.dejaLa(
      dto.id,
      async (id) => {
        const d = await this.prisma.healthSportReminder.findUnique({
          where: { id },
          select: { ...REMINDER, userId: true },
        });
        return d ? { userId: d.userId, r: d } : null;
      },
      userId,
    );
    if (existe) return existe;
    const position =
      dto.position ??
      (await this.prisma.healthSportReminder.count({
        where: { userId, deletedAt: null },
      }));
    return this.prisma.healthSportReminder.create({
      data: {
        id: dto.id,
        userId,
        name: dto.name.trim(),
        days: dto.days,
        times: dto.times,
        sameTime: dto.sameTime ?? true,
        active: dto.active ?? true,
        position,
      },
      select: REMINDER,
    });
  }

  async updateReminder(userId: string, id: string, dto: UpdateReminderDto) {
    await this.mien('healthSportReminder', userId, id);
    return this.prisma.healthSportReminder.update({
      where: { id },
      data: { ...dto, name: dto.name?.trim() },
      select: REMINDER,
    });
  }

  async deleteReminder(userId: string, id: string) {
    await this.mien('healthSportReminder', userId, id);
    await this.prisma.healthSportReminder.update({
      where: { id },
      data: { deletedAt: this.clock.now() },
    });
  }

  // ── Ce que je vois des autres ─────────────────────────────────────

  /** Ce que `moi` voit de `p` : ce qu'il partage avec le foyer, et pour un enfant suivi, ce que ses adultes suivent. */
  private visible(moiId: string, profil: Profil, mineur: boolean) {
    const suivi = mineur && profil.followers.includes(moiId);
    return {
      drinks: profil.shareDrinks || (suivi && profil.childDrinks),
      weight: profil.shareWeight || (suivi && profil.childWeight),
      sport: profil.shareSport || (suivi && profil.childSport),
    };
  }

  async people(user: AuthenticatedUser) {
    const jour = await this.aujourdhui();
    const autres = await this.prisma.user.findMany({
      where: { deletedAt: null, id: { not: user.id }, healthProfile: { isNot: null } },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        birthDate: true,
        avatarColor: true,
        healthProfile: true,
      },
      orderBy: { firstName: 'asc' },
    });
    return autres
      .map((u) => {
        const age = this.age(u, jour);
        const mineur = estMineur(age);
        const v = this.visible(user.id, u.healthProfile!, mineur);
        return {
          id: u.id,
          firstName: u.firstName,
          lastName: u.lastName,
          avatarColor: u.avatarColor,
          age,
          minor: mineur,
          sees: v,
        };
      })
      .filter((p) => p.sees.drinks || p.sees.weight || p.sees.sport);
  }

  /** Les objectifs des sept derniers jours, calculés ici : le repère choisi ne sort pas du serveur. */
  private objectifs(
    profil: Profil,
    age: number | null,
    rappels: { days: number; active: boolean }[],
    jour: DateTime,
  ) {
    return Array.from({ length: 7 }, (_, i) => {
      const d = jour.minus({ days: 6 - i });
      const sport = rappels.some((r) => r.active && prevuCeJour(r.days, d.weekday - 1));
      return {
        date: d.toISODate()!,
        goalMl: objectifDuJour(
          {
            repere: profil.waterReference,
            objectifMl: profil.waterGoalMl,
            bonusSport: profil.sportBoost,
          },
          age,
          sport,
        ),
      };
    });
  }

  async person(user: AuthenticatedUser, id: string) {
    const [p, profil, jour] = await Promise.all([
      this.personne(id),
      this.profilDe(id),
      this.aujourdhui(),
    ]);
    const age = this.age(p, jour);
    const mineur = estMineur(age);
    const v =
      id === user.id
        ? { drinks: true, weight: true, sport: true }
        : this.visible(user.id, profil, mineur);
    if (!v.drinks && !v.weight && !v.sport)
      throw AppException.notFound('Rien de partagé.');
    const rappels = await this.reminders(id);
    const debut = jour.minus({ days: 6 }).startOf('day').toJSDate();
    return {
      id: p.id,
      firstName: p.firstName,
      lastName: p.lastName,
      age,
      minor: mineur,
      drinks: v.drinks
        ? {
            dayStart: profil.dayStart,
            dayEnd: profil.dayEnd,
            goals: this.objectifs(profil, age, rappels, jour),
            list: await this.drinks(id, { from: debut.toISOString() }),
          }
        : null,
      weight: v.weight
        ? {
            weighings: await this.weighings(id, {}),
            // La courbe seulement pour un enfant : ni objectif ni IMC d'adulte.
            // Sa taille sert à sa courbe de taille, si elle est suivie.
            heightCm: mineur && !profil.heightTracking ? null : p.heightCm,
            sex: p.sex,
            targetKg: mineur ? null : profil.targetKg,
            sporty: profil.sporty,
            heightTracking: profil.heightTracking,
            heights: profil.heightTracking ? await this.heights(id) : [],
          }
        : null,
      sport: v.sport ? rappels : null,
    };
  }

  // ── Les enfants ───────────────────────────────────────────────────

  private peutRegler(user: AuthenticatedUser, profil: Profil): boolean {
    return (
      user.rights.includes(Right.MANAGE_MEMBERS) || profil.followers.includes(user.id)
    );
  }

  async children(user: AuthenticatedUser) {
    const jour = await this.aujourdhui();
    const tous = await this.prisma.user.findMany({
      where: { deletedAt: null, birthDate: { not: null } },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        birthDate: true,
        healthProfile: true,
      },
      orderBy: { firstName: 'asc' },
    });
    const noms = new Map(tous.map((u) => [u.id, u]));
    const adultes = await this.prisma.user.findMany({
      where: { deletedAt: null },
      select: { id: true, firstName: true, lastName: true, birthDate: true },
    });
    adultes.forEach((a) => noms.set(a.id, { ...a, healthProfile: null }));
    return tous
      .filter((u) => estMineur(this.age(u, jour)))
      .map((u) => ({ u, profil: (u.healthProfile as Profil | null) ?? { ...DEFAUTS } }))
      .filter(({ profil }) => this.peutRegler(user, profil))
      .map(({ u, profil }) => ({
        id: u.id,
        firstName: u.firstName,
        lastName: u.lastName,
        age: this.age(u, jour),
        followers: profil.followers
          .map((f) => noms.get(f))
          .filter((f) => f !== undefined)
          .map((f) => ({ id: f.id, firstName: f.firstName, lastName: f.lastName })),
        drinks: profil.childDrinks,
        sport: profil.childSport,
        weight: profil.childWeight,
      }));
  }

  async updateChild(user: AuthenticatedUser, id: string, dto: UpdateChildDto) {
    const [enfant, profil, jour] = await Promise.all([
      this.personne(id),
      this.profilDe(id),
      this.aujourdhui(),
    ]);
    if (!estMineur(this.age(enfant, jour))) {
      throw AppException.badRequest(
        ErrorCode.FIELD_NOT_APPLICABLE,
        'Ce réglage ne vaut que pour un enfant.',
      );
    }
    if (!this.peutRegler(user, profil)) {
      throw AppException.forbidden(
        ErrorCode.FORBIDDEN_RIGHT,
        'Réservé aux adultes qui gèrent les membres ou suivent cet enfant.',
      );
    }
    let followers = profil.followers;
    if (dto.followers) {
      const candidats = await this.prisma.user.findMany({
        where: { id: { in: dto.followers }, deletedAt: null },
        select: { id: true, birthDate: true },
      });
      // Seul un adulte suit un enfant.
      followers = candidats.filter((c) => !estMineur(this.age(c, jour))).map((c) => c.id);
    }
    const data = {
      followers,
      childDrinks: dto.drinks ?? profil.childDrinks,
      childSport: dto.sport ?? profil.childSport,
      childWeight: dto.weight ?? profil.childWeight,
    };
    await this.prisma.healthProfile.upsert({
      where: { userId: id },
      create: { userId: id, ...data },
      update: data,
    });
    return (await this.children(user)).find((c) => c.id === id) ?? null;
  }
}
