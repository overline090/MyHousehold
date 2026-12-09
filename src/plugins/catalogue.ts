/**
 * Les plugins livrés avec MyHousehold. Un plugin est une fonctionnalité
 * qu'un foyer active ou non ; seuls ceux d'ici existent — pas de
 * plugin venu d'ailleurs. Un plugin n'entre ici qu'une fois écrit.
 */
export interface Plugin {
  id: string;
  nom: string;
  description: string;
  /** Ce qu'il ajoute : une page, une tuile d'accueil, un réglage du profil… */
  apporte: string[];
}

export const CATALOGUE: Plugin[] = [
  {
    id: 'stock',
    nom: 'Gestion de stock',
    description:
      'Des tableaux d’articles (garde-manger, salle de bain…) : quantité et minimum, péremption, lien pour racheter.',
    apporte: ['Page', 'Tuile'],
  },
  {
    id: 'fiches',
    nom: 'Fiches à QR code',
    description:
      'De petites pages qui s’ouvrent en scannant un QR code : la pharmacie (scanner une boîte, chercher par symptôme), le Wi-Fi des invités, les consignes pour la baby-sitter.',
    apporte: ['Page'],
  },
  {
    id: 'sante',
    nom: 'Santé',
    description:
      'Boire assez (objectif, rappel seulement en retard), suivre son poids (courbe, IMC, objectif) et des rappels de sport. Tout reste privé par défaut ; chacun choisit ce que le foyer voit.',
    apporte: ['Page', 'Tuile'],
  },
];
