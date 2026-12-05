import type { Snippet } from 'svelte';

/**
 * La tête d'une page : ses boutons, et l'action principale, qui dit ce
 * qu'elle crée (« Nouvelle tâche », « Nouveau rendez-vous »…). La page
 * les déclare, le cadre les affiche à côté du titre de la page.
 */
export const barre = $state<{
  /** Un titre à la place du nom de la page (le stock y met le tableau choisi, avec son icône). */
  titre: Snippet | null;
  /** Une colonne entre le menu et la page (les tableaux du stock) ; en haut de la page sur téléphone. */
  colonne: Snippet | null;
  actions: Snippet | null;
  rafraichir: number;
  ajouter: { libelle: string; faire: () => void } | null;
  /** L'ajout rapide (tâche ou rendez-vous), ouvert depuis l'accueil. */
  ajoutRapide: boolean;
}>({
  titre: null,
  colonne: null,
  actions: null,
  rafraichir: 0,
  ajouter: null,
  ajoutRapide: false,
});

/** Après un ajout : la page en cours se recharge. */
export function signalerUnChangement(): void {
  barre.rafraichir += 1;
}
