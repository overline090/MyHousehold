import type { Contenu } from '../../lib/fiches/types';

/** Ce que le plugin Fiches échange avec le serveur, côté foyer. */
export interface ResumeFiche {
  id: string;
  nom: string;
  icone: string | null;
  couleur: string | null;
  publiee: boolean;
  /** Le brouillon diffère de ce que voient les visiteurs. */
  modifiee: boolean;
  publieeLe: string | null;
  pages: number;
  blocs: string[];
  scans: number;
  dernierScan: string | null;
}

export interface Fiche extends ResumeFiche {
  brouillon: Contenu;
  publie: Contenu | null;
}

export interface QrDeFiche {
  lien: string;
  svg: string;
  /** Le lien ne marche que sur le réseau de la maison. */
  local: boolean;
  base: string;
}

export const COULEURS_FICHES = ['#B91C1C', '#0369A1', '#7C3AED', '#15803D', '#0F766E', '#D97706', '#DB2777', '#475569'];

const NOMS_DES_BLOCS: Record<string, string> = {
  texte: 'Texte',
  attention: 'Attention',
  numeros: 'Numéros utiles',
  image: 'Image',
  lien: 'Lien',
  choixUnique: 'Choix unique',
  choixMultiples: 'Choix multiples',
  scanner: 'Scanner',
  wifi: 'Wi-Fi',
};

export function blocsEnMots(types: string[]): string {
  return types.map((t) => NOMS_DES_BLOCS[t] ?? t).join(' · ');
}

/** « Scannée il y a 2 jours », « Jamais scannée ». */
export function dernierScanEnMots(f: ResumeFiche, maintenant = new Date()): string {
  if (!f.publiee) return 'Pas encore publiée';
  if (!f.dernierScan) return 'Jamais scannée';
  const jours = Math.floor((maintenant.getTime() - new Date(f.dernierScan).getTime()) / 86_400_000);
  if (jours <= 0) return 'Scannée aujourd’hui';
  if (jours === 1) return 'Scannée hier';
  return `Scannée il y a ${jours} jours`;
}
