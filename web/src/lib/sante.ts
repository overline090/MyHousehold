import { api } from './session.svelte';
import { minutesDe } from './sante-calculs';

export * from './sante-calculs';

export interface ProfilSante {
  waterReference: string | null;
  waterGoalMl: number | null;
  sportBoost: boolean;
  waterReminders: boolean;
  dayStart: number;
  dayEnd: number;
  reminderEvery: number;
  /** La taille du compte (Mon compte), en cm. */
  heightCm: number | null;
  /** Le suivi de taille, activable si le sexe et la taille sont déclarés. */
  heightTracking: boolean;
  /** HOMME | FEMME, déclaré dans Mon compte. */
  sex: 'HOMME' | 'FEMME' | null;
  targetKg: number | null;
  pace: string;
  sporty: boolean;
  shareDrinks: boolean;
  shareWeight: boolean;
  shareSport: boolean;
  age: number | null;
  minor: boolean;
  followedBy: {
    followers: Nom[];
    drinks: boolean;
    sport: boolean;
    weight: boolean;
  } | null;
}

export interface Nom {
  id: string;
  firstName: string;
  lastName: string;
}

export interface Boisson {
  id: string;
  at: string;
  ml: number;
}

export interface PeseeSante {
  id: string;
  at: string;
  kg: number;
  waistCm: number | null;
  source: string;
}

export interface MesureTaille {
  id: string;
  at: string;
  cm: number;
}

export interface RappelSport {
  id: string;
  name: string;
  days: number;
  times: string[];
  sameTime: boolean;
  active: boolean;
  position: number;
}

export interface VueDeQuelquun extends Nom {
  age: number | null;
  minor: boolean;
  drinks: {
    dayStart: number;
    dayEnd: number;
    goals: { date: string; goalMl: number }[];
    list: Boisson[];
  } | null;
  weight: {
    weighings: PeseeSante[];
    heightCm: number | null;
    sex?: 'HOMME' | 'FEMME' | null;
    targetKg: number | null;
    sporty: boolean;
    heightTracking?: boolean;
    heights?: MesureTaille[];
  } | null;
  sport: RappelSport[] | null;
}

export interface QuelquunDuFoyer extends Nom {
  avatarColor: string;
  age: number | null;
  minor: boolean;
  sees: { drinks: boolean; weight: boolean; sport: boolean };
}

export interface Enfant extends Nom {
  age: number | null;
  followers: Nom[];
  drinks: boolean;
  sport: boolean;
  weight: boolean;
}

export const JOURS_COURTS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
export const JOURS = [
  'lundi',
  'mardi',
  'mercredi',
  'jeudi',
  'vendredi',
  'samedi',
  'dimanche',
];

/** « 2,1 L », « 0,25 L ». */
export function litres(ml: number): string {
  const l = ml / 1000;
  return `${l.toLocaleString('fr-FR', { minimumFractionDigits: l % 1 === 0 ? 1 : 1, maximumFractionDigits: 2 })} L`;
}

/** « 25 cl ». */
export function cl(ml: number): string {
  return `${(ml / 10).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} cl`;
}

export function kg(v: number, decimales = 1): string {
  return `${v.toLocaleString('fr-FR', { minimumFractionDigits: decimales, maximumFractionDigits: decimales })} kg`;
}

/** Minutes depuis minuit → « 8 h », « 21 h 30 ». */
export function heureDeMinutes(m: number): string {
  const h = Math.floor(m / 60);
  const mn = m % 60;
  return mn ? `${h} h ${String(mn).padStart(2, '0')}` : `${h} h`;
}

/** Lundi = 0 dans un fuseau. */
export function jourDeLaSemaine(d: Date, fuseau: string): number {
  const nom = new Intl.DateTimeFormat('en-GB', {
    timeZone: fuseau,
    weekday: 'short',
  }).format(d);
  return ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(nom);
}

/** La minute du jour dans un fuseau. */
export function minuteDuJour(d: Date, fuseau: string): number {
  const [h, m] = new Intl.DateTimeFormat('en-GB', {
    timeZone: fuseau,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  })
    .format(d)
    .split(':')
    .map(Number);
  return h * 60 + m;
}

/** « AAAA-MM-JJ » dans un fuseau. */
export function dateLocale(d: Date, fuseau: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: fuseau,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

/** « 14:05 » dans un fuseau. */
export function heureDe(iso: string, fuseau: string): string {
  return new Intl.DateTimeFormat('fr-FR', {
    timeZone: fuseau,
    hour: 'numeric',
    minute: '2-digit',
  })
    .format(new Date(iso))
    .replace(' h ', ':');
}

/** Les heures d'un rappel, lisibles : « 18:30 », « 7:15 · 9:00 le week-end ». */
export function heuresEnClair(
  r: Pick<RappelSport, 'days' | 'times' | 'sameTime'>,
): string {
  const jours = [0, 1, 2, 3, 4, 5, 6].filter((j) => r.days & (1 << j));
  const heures = jours.map((j) => r.times[j]);
  if (r.sameTime || new Set(heures).size <= 1) return heures[0] ?? r.times[0];
  const semaine = jours.filter((j) => j < 5).map((j) => r.times[j]);
  const weekend = jours.filter((j) => j >= 5).map((j) => r.times[j]);
  if (new Set(semaine).size === 1 && new Set(weekend).size === 1)
    return `${semaine[0]} · ${weekend[0]} le week-end`;
  return jours.map((j) => `${JOURS_COURTS[j]} ${r.times[j]}`).join(' · ');
}

/** La prochaine fois qu'un rappel sonne : « Aujourd’hui à 18:30 », « Demain à 7:15 », « Lundi à 18:30 », « En pause ». */
export function prochaineFois(r: RappelSport, maintenant: Date, fuseau: string): string {
  if (!r.active) return 'En pause';
  const jour = jourDeLaSemaine(maintenant, fuseau);
  const minute = minuteDuJour(maintenant, fuseau);
  for (let d = 0; d <= 7; d++) {
    const j = (jour + d) % 7;
    if (!(r.days & (1 << j))) continue;
    const h = r.times[j];
    if (d === 0 && minutesDe(h) <= minute) continue;
    const quand =
      d === 0
        ? 'Aujourd’hui'
        : d === 1
          ? 'Demain'
          : JOURS[j][0].toUpperCase() + JOURS[j].slice(1);
    return `${quand} à ${h}`;
  }
  return 'En pause';
}

export function nouvelId(): string {
  return crypto.randomUUID();
}

export const chargerProfil = () => api<ProfilSante>('/sante/profile');
export const changerProfil = (p: Partial<ProfilSante>) =>
  api<ProfilSante>('/sante/profile', { method: 'PATCH', body: JSON.stringify(p) });
export const chargerVue = (id: string) => api<VueDeQuelquun>(`/sante/people/${id}`);
