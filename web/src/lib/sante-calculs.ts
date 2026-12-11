/**
 * Les calculs du plugin Santé — copie de src/sante/calculs.ts côté
 * serveur (et de core/Sante.kt dans l’app) : les trois doivent rester
 * identiques.
 *
 * Repères de l'EFSA pour l'eau : 2,0 L par jour pour une femme, 2,5 L pour
 * un homme, tout compris. Les repas en apportent environ un cinquième :
 * restent 1,6 L et 2,0 L à boire.
 */

export type Repere = 'HOMME' | 'FEMME' | 'AGE' | 'PERSO';
export type Rythme = 'DOUX' | 'REGULIER' | 'SANS_DATE';

export const REPERE_HOMME_ML = 2000;
export const REPERE_FEMME_ML = 1600;
export const BONUS_SPORT_ML = 500;
export const VERRE_ML = 250;
export const MAJORITE = 18;
export const IMC_MINIMUM = 18.5;

/** Ce qu'il reste à boire selon l'âge, boissons seulement. */
export function objectifSelonAge(age: number | null): number {
  if (age === null || age >= 14) return 1600;
  if (age >= 9) return 1400;
  if (age >= 4) return 1100;
  return 900;
}

/** L'âge en années pleines à une date (« AAAA-MM-JJ »), ou null sans date de naissance. */
export function ageLe(naissance: string | null, jour: string): number | null {
  if (!naissance) return null;
  const [an, mois, j] = naissance.slice(0, 10).split('-').map(Number);
  const [an2, mois2, j2] = jour.slice(0, 10).split('-').map(Number);
  return an2 - an - (mois2 < mois || (mois2 === mois && j2 < j) ? 1 : 0);
}

export function estMineur(age: number | null): boolean {
  return age !== null && age < MAJORITE;
}

/**
 * Le repère tant que rien n'est choisi : selon l'âge pour un enfant, le
 * repère le plus bas pour un adulte — mieux vaut proposer un peu moins
 * que pousser à trop boire.
 */
export function repereEffectif(repere: string | null, age: number | null): Repere {
  if (repere === 'HOMME' || repere === 'FEMME' || repere === 'AGE' || repere === 'PERSO')
    return repere;
  return estMineur(age) ? 'AGE' : 'FEMME';
}

export interface ReglagesEau {
  repere: string | null;
  objectifMl: number | null;
  bonusSport: boolean;
}

/** L'objectif du jour, en ml : le repère, plus 0,5 L un jour de sport. */
export function objectifDuJour(
  r: ReglagesEau,
  age: number | null,
  jourDeSport: boolean,
): number {
  let base: number;
  switch (repereEffectif(r.repere, age)) {
    case 'HOMME':
      base = REPERE_HOMME_ML;
      break;
    case 'FEMME':
      base = REPERE_FEMME_ML;
      break;
    case 'AGE':
      base = objectifSelonAge(age);
      break;
    case 'PERSO':
      base = r.objectifMl ?? REPERE_FEMME_ML;
      break;
  }
  return base + (r.bonusSport && jourDeSport ? BONUS_SPORT_ML : 0);
}

/**
 * Ce qu'on prévoyait d'avoir bu à cette minute de la journée : l'objectif
 * réparti régulièrement entre le début et la fin de la journée.
 */
export function attenduA(
  objectif: number,
  minute: number,
  debut: number,
  fin: number,
): number {
  if (fin <= debut || minute <= debut) return 0;
  if (minute >= fin) return objectif;
  return Math.round((objectif * (minute - debut)) / (fin - debut));
}

export function enRetard(
  bu: number,
  objectif: number,
  minute: number,
  debut: number,
  fin: number,
): boolean {
  return bu < objectif && bu < attenduA(objectif, minute, debut, fin);
}

/**
 * La prochaine minute où rappeler de boire, ou null : le moment où le
 * rythme dépasse ce qui a été bu d'un verre, jamais avant `dernier +
 * ecart`, jamais hors de la journée, jamais une fois l'objectif atteint.
 */
export function prochainRappelEau(p: {
  bu: number;
  objectif: number;
  maintenant: number;
  debut: number;
  fin: number;
  ecart: number;
  dernier: number | null;
}): number | null {
  if (p.bu >= p.objectif || p.fin <= p.debut) return null;
  // Le rythme rattrape ce qui a été bu, plus un verre.
  const cible = Math.min(p.bu + VERRE_ML, p.objectif);
  let minute = p.debut + Math.ceil(((p.fin - p.debut) * cible) / p.objectif);
  minute = Math.max(minute, p.maintenant, p.debut);
  if (p.dernier !== null) minute = Math.max(minute, p.dernier + p.ecart);
  return minute < p.fin ? minute : null;
}

// ── Poids ───────────────────────────────────────────────────────────

export function imc(kg: number, tailleCm: number): number {
  const m = tailleCm / 100;
  return kg / (m * m);
}

export type Corpulence = 'INSUFFISANCE' | 'NORMALE' | 'SURPOIDS' | 'OBESITE';

/** Les seuils de l'OMS, pour un adulte. */
export function corpulence(valeur: number): Corpulence {
  if (valeur < 18.5) return 'INSUFFISANCE';
  if (valeur < 25) return 'NORMALE';
  if (valeur < 30) return 'SURPOIDS';
  return 'OBESITE';
}

/** Le poids visé le plus bas qu'on propose : celui d'un IMC de 18,5. */
export function poidsMinimum(tailleCm: number): number {
  const m = tailleCm / 100;
  return Math.ceil(IMC_MINIMUM * m * m * 10) / 10;
}

/** L'IMC le plus haut d'une corpulence normale, selon l'OMS. */
export const IMC_MAXIMUM = 24.9;

/** Le poids le plus haut d'une corpulence normale : celui d'un IMC de 24,9. */
export function poidsMaximum(tailleCm: number): number {
  const m = tailleCm / 100;
  return Math.floor(IMC_MAXIMUM * m * m * 10) / 10;
}

/**
 * Un poids « idéal » indicatif, selon la formule de Lorentz : taille − 100
 * − (taille − 150) / 4 pour un homme, / 2,5 pour une femme. Ramené dans la
 * corpulence normale, et seulement pour un adulte de 140 à 220 cm.
 */
export function poidsIdeal(tailleCm: number, sexe: string | null): number | null {
  if ((sexe !== 'HOMME' && sexe !== 'FEMME') || tailleCm < 140 || tailleCm > 220) return null;
  const brut = tailleCm - 100 - (tailleCm - 150) / (sexe === 'HOMME' ? 4 : 2.5);
  const borne = Math.min(Math.max(brut, poidsMinimum(tailleCm)), poidsMaximum(tailleCm));
  return Math.round(borne * 10) / 10;
}

export function kgParSemaine(rythme: string): number | null {
  if (rythme === 'DOUX') return 0.25;
  if (rythme === 'REGULIER') return 0.5;
  return null;
}

/** Le nombre de semaines pour atteindre le poids visé, ou null sans date. */
export function semainesPourAtteindre(
  actuel: number,
  vise: number,
  rythme: string,
): number | null {
  const pas = kgParSemaine(rythme);
  if (pas === null) return null;
  return Math.ceil(Math.abs(actuel - vise) / pas);
}

export interface Pesee {
  at: Date | string;
  kg: number;
}

/** La moyenne des pesées des sept derniers jours, ou null. */
export function moyenneDeLaSemaine(pesees: Pesee[], maintenant: Date): number | null {
  const depuis = maintenant.getTime() - 7 * 86_400_000;
  const l = pesees.filter(
    (p) =>
      new Date(p.at).getTime() > depuis &&
      new Date(p.at).getTime() <= maintenant.getTime(),
  );
  if (l.length === 0) return null;
  return l.reduce((s, p) => s + p.kg, 0) / l.length;
}

/** La courbe lissée : chaque point est la moyenne des quatre dernières pesées. */
export function moyenneGlissante(pesees: Pesee[], n = 4): number[] {
  const tri = [...pesees].sort(
    (a, b) => new Date(a.at).getTime() - new Date(b.at).getTime(),
  );
  return tri.map((_, i) => {
    const fenetre = tri.slice(Math.max(0, i - n + 1), i + 1);
    return fenetre.reduce((s, p) => s + p.kg, 0) / fenetre.length;
  });
}

// ── Rappels de sport ────────────────────────────────────────────────

/** Lundi = 0 … dimanche = 6. */
export function prevuCeJour(jours: number, jourDeLaSemaine: number): boolean {
  return (jours & (1 << jourDeLaSemaine)) !== 0;
}

export const HEURE = /^([01]?\d|2[0-3]):[0-5]\d$/;

export function minutesDe(heure: string): number {
  const [h, m] = heure.split(':').map(Number);
  return h * 60 + m;
}
