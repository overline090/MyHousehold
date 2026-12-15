/**
 * Le contenu d'une fiche, comme le serveur le valide (src/fiches/contenu.ts).
 * L'éditeur l'écrit, la page des visiteurs et l'aperçu le lisent.
 */
export type Bloc =
  | { type: 'texte'; id: string; titre: string; texte: string }
  | { type: 'attention'; id: string; niveau: 'orange' | 'rouge'; texte: string }
  | { type: 'numeros'; id: string; titre: string; numeros: { nom: string; numero: string }[] }
  | { type: 'image'; id: string; image: string | null; legende: string }
  | { type: 'lien'; id: string; texte: string; url: string }
  | { type: 'choixUnique'; id: string; question: string; choix: ChoixVers[] }
  | { type: 'choixMultiples'; id: string; question: string; tableau: string | null; choix: Choix[]; resultats: Resultat[] }
  | { type: 'scanner'; id: string; tableau: string | null }
  | { type: 'wifi'; id: string; reseau: string; motDePasse: string; securite: 'WPA' | 'WEP' | 'nopass' };

/** Un choix : image, titre, description, chacun facultatif (au moins une image ou un titre pour s'afficher). */
export interface Choix {
  id: string;
  image: string | null;
  titre: string;
  description: string;
  /** Lu par les lecteurs d'écran quand l'image est seule. */
  alt: string;
}

/** Un choix unique : il ouvre une page de la fiche, ou un site. */
export interface ChoixVers extends Choix {
  vers: 'page' | 'lien';
  page: string | null;
  url: string;
}

/** Un article du stock, ou une proposition libre (titre, image), avec une note. */
export interface Proposition {
  id: string;
  article: string | null;
  titre: string;
  note: string;
  image: string | null;
}

/** Ce que donnent des choix multiples quand tous ceux de `quand` sont touchés. */
export interface Resultat {
  id: string;
  quand: string[];
  aSavoir: string;
  vers: 'propositions' | 'page' | 'lien';
  page: string | null;
  url: string;
  propositions: Proposition[];
}

export interface PageFiche {
  id: string;
  titre: string;
  blocs: Bloc[];
}

export interface Contenu {
  /** L'avertissement « ce n'est pas un avis médical », en bas de chaque page. */
  avertissementSante: boolean;
  pages: PageFiche[];
}

export interface ArticleVisible {
  id: string;
  nom: string;
  icone: string | null;
  couleur: string | null;
  image: string | null;
  quantite: number;
  minimum: number | null;
  perime: string | null;
  etat: 'ok' | 'bientot' | 'perime' | 'vide';
  detail: string | null;
  lien: string | null;
}

/** Ce qu'il faut, en plus du contenu, pour dessiner la fiche. */
export interface Rendu {
  articles: Record<string, ArticleVisible>;
  wifi: Record<string, string>;
  medicale: boolean;
}

/** L'en-tête de la fiche : son nom, son image, le foyer. */
export interface EnTeteFiche {
  nom: string;
  icone: string | null;
  couleur: string | null;
  foyer: string;
}

export type TypeDeBloc = Bloc['type'];

/** Un identifiant court pour une page, un bloc, un choix : unique dans la fiche. */
export function nouvelId(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

export function blocVide(type: TypeDeBloc): Bloc {
  const id = nouvelId();
  switch (type) {
    case 'texte':
      return { type, id, titre: '', texte: '' };
    case 'attention':
      return { type, id, niveau: 'orange', texte: '' };
    case 'numeros':
      return { type, id, titre: 'Numéros utiles', numeros: [{ nom: '', numero: '' }] };
    case 'image':
      return { type, id, image: null, legende: '' };
    case 'lien':
      return { type, id, texte: '', url: '' };
    case 'scanner':
      return { type, id, tableau: null };
    case 'choixUnique':
      return { type, id, question: '', choix: [] };
    case 'choixMultiples':
      return { type, id, question: '', tableau: null, choix: [], resultats: [] };
    case 'wifi':
      return { type, id, reseau: '', motDePasse: '', securite: 'WPA' };
  }
}

export const TYPES_DE_BLOCS: { type: TypeDeBloc; nom: string; description: string; icone: string; stock?: true }[] = [
  { type: 'texte', nom: 'Texte', description: 'Un titre, un paragraphe, une liste.', icone: 'texte' },
  { type: 'attention', nom: 'Attention', description: 'Un encadré orange ou rouge, en haut de la page.', icone: 'attention' },
  { type: 'numeros', nom: 'Numéros utiles', description: 'Un nom, un numéro : on appelle d’un toucher.', icone: 'tel' },
  { type: 'image', nom: 'Image', description: 'Une photo : où est rangé quoi.', icone: 'image' },
  { type: 'lien', nom: 'Lien', description: 'Vers un site : une notice, un tutoriel.', icone: 'lien' },
  { type: 'choixUnique', nom: 'Choix unique', description: 'Une question, des choix : chacun ouvre sa page ou son lien.', icone: 'chevron' },
  { type: 'choixMultiples', nom: 'Choix multiples', description: 'On touche plusieurs choix : la fiche montre ce que donne leur combinaison.', icone: 'coche' },
  { type: 'scanner', nom: 'Scanner un code-barres', description: 'Le visiteur scanne un article : ce qu’en dit le stock.', icone: 'scanner', stock: true },
  { type: 'wifi', nom: 'Wi-Fi', description: 'Le nom du réseau, le mot de passe, et son QR code.', icone: 'wifi' },
];

/** Les dessins propres aux fiches, sur la grille de 24 des autres icônes. */
export const DESSINS: Record<string, string> = {
  texte: '<path d="M5 6h14M12 6v13M9 19h6"/>',
  attention: '<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17h.01"/>',
  tel: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
  scanner: '<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M7 12h10"/>',
  thermometre: '<path d="M14 14.8V4a2 2 0 0 0-4 0v10.8a4 4 0 1 0 4 0z"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>',
  lien: '<path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>',
  page: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/>',
  chevron: '<path d="m9 6 6 6-6 6"/>',
  retour: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  wifi: '<path d="M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M12 19.5h.01"/>',
  fiche: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM18 18h3v3h-3zM14 20h2M20 14h1"/>',
  clavier: '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>',
  photo: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  copier: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M4 16V4h12"/>',
  imprimer: '<path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M6 14h12v7H6z"/>',
  tourner: '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>',
  oeil: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  poubelle: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  haut: '<path d="m6 15 6-6 6 6"/>',
  crayon: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  poignee: '<circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/>',
  bas: '<path d="m6 9 6 6 6-6"/>',
  coche: '<path d="m5 12 5 5 9-10"/>',
};

/** Un choix se montre s'il a au moins une image ou un titre. */
export function visible(c: Choix): boolean {
  return Boolean(c.image || c.titre.trim());
}

/**
 * Ce que donnent les choix touchés : les résultats dont tous les choix
 * sont touchés, les combinaisons les plus précises d'abord.
 */
export function resultatsPour(resultats: Resultat[], touches: string[]): Resultat[] {
  if (touches.length === 0) return [];
  return resultats
    .map((r, i) => ({ r, i }))
    .filter(({ r }) => r.quand.length > 0 && r.quand.every((q) => touches.includes(q)))
    .sort((a, b) => b.r.quand.length - a.r.quand.length || a.i - b.i)
    .map(({ r }) => r);
}

/** Les images que cite le contenu : celles des blocs image, des choix, des propositions. */
export function imagesDuContenu(contenu: Contenu): string[] {
  const noms = new Set<string>();
  for (const p of contenu.pages)
    for (const b of p.blocs) {
      if (b.type === 'image' && b.image) noms.add(b.image);
      if (b.type === 'choixUnique' || b.type === 'choixMultiples') for (const c of b.choix) if (c.image) noms.add(c.image);
      if (b.type === 'choixMultiples') for (const r of b.resultats) for (const x of r.propositions) if (x.image) noms.add(x.image);
    }
  return [...noms];
}

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const MOIS_COURTS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

/** « jusqu'en mars 2027 », « Périme le 18 déc. », « Périmé » : l'état d'un article, en mots. */
export function etatEnMots(a: ArticleVisible): { texte: string; ton: 'ok' | 'ambre' | 'rouge' } {
  if (a.etat === 'vide') return { texte: 'Plus en stock', ton: 'rouge' };
  if (a.etat === 'perime') return { texte: 'Périmé', ton: 'rouge' };
  const [an, mois, jour] = (a.perime ?? '').split('-').map(Number);
  if (a.etat === 'bientot') return { texte: `Périme le ${jour === 1 ? '1er' : jour} ${MOIS_COURTS[mois - 1]}`, ton: 'ambre' };
  const quantite = `${a.quantite} en stock`;
  return { texte: a.perime ? `${quantite} · jusqu’en ${MOIS[mois - 1]} ${an}` : quantite, ton: 'ok' };
}
