/**
 * Les catégories de l'IMC d'un adulte, selon l'OMS, avec leur couleur :
 * de quoi les nommer, les colorer et les montrer sur une jauge ou une courbe.
 */
export interface CategorieImc {
  cle: 'MAIGREUR' | 'NORMALE' | 'SURPOIDS' | 'OBESITE';
  libelle: string;
  de: number;
  a: number;
  couleur: string;
}

export const CATEGORIES_IMC: CategorieImc[] = [
  { cle: 'MAIGREUR', libelle: 'Maigreur', de: 0, a: 18.5, couleur: 'var(--imc-maigreur)' },
  { cle: 'NORMALE', libelle: 'Normal', de: 18.5, a: 25, couleur: 'var(--imc-normale)' },
  { cle: 'SURPOIDS', libelle: 'Surpoids', de: 25, a: 30, couleur: 'var(--imc-surpoids)' },
  { cle: 'OBESITE', libelle: 'Obésité', de: 30, a: 100, couleur: 'var(--imc-obesite)' },
];

export function categorieImc(v: number): CategorieImc {
  return CATEGORIES_IMC.find((c) => v < c.a) ?? CATEGORIES_IMC[CATEGORIES_IMC.length - 1];
}

/** Le nom en entier, avec la classe d'obésité : modérée, sévère, morbide. */
export function corpulenceEnClair(v: number): string {
  if (v < 18.5) return v < 16 ? 'Maigreur marquée' : 'Maigreur';
  if (v < 25) return 'Corpulence normale';
  if (v < 30) return 'Surpoids';
  if (v < 35) return 'Obésité modérée';
  if (v < 40) return 'Obésité sévère';
  return 'Obésité morbide';
}
