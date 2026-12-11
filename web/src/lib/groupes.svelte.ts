import { preferences } from './preferences.svelte';
import { api } from './session.svelte';

/**
 * Ranger des tâches par groupe, sur n'importe quelle page : l'accueil,
 * l'agenda… dans l'ordre des groupes du foyer, les tâches sans groupe à la
 * fin. La page Tâches a son propre rangement, plus riche.
 */

export interface GroupeDeTache {
  id: string;
  name: string;
  color: string;
  icon?: string | null;
}

export interface Section<T> {
  cle: string;
  groupe: GroupeDeTache | null;
  elements: T[];
}

/** L'ordre des groupes du foyer, chargé une fois par session de page. */
const ordre = $state<{ ids: string[]; charge: boolean }>({ ids: [], charge: false });
let enCours: Promise<void> | null = null;

export function chargerOrdreDesGroupes(): Promise<void> {
  enCours ??= api<{ id: string }[]>('/task-groups')
    .then((g) => {
      ordre.ids = g.map((x) => x.id);
    })
    .catch(() => {})
    .finally(() => {
      ordre.charge = true;
    });
  return enCours;
}

/** La préférence « ranger les tâches par groupe sur toutes les pages ». */
export function rangerParGroupe(): boolean {
  return preferences.valeurs.tachesParGroupe ?? false;
}

export function parGroupe<T>(elements: T[], groupeDe: (e: T) => GroupeDeTache | null | undefined): Section<T>[] {
  const sections = new Map<string, Section<T>>();
  for (const e of elements) {
    const g = groupeDe(e) ?? null;
    const cle = g?.id ?? 'aucun';
    let s = sections.get(cle);
    if (!s) sections.set(cle, (s = { cle, groupe: g, elements: [] }));
    s.elements.push(e);
  }
  const rang = (s: Section<T>) => {
    if (!s.groupe) return Number.MAX_SAFE_INTEGER;
    const i = ordre.ids.indexOf(s.groupe.id);
    return i < 0 ? Number.MAX_SAFE_INTEGER - 1 : i;
  };
  return [...sections.values()].sort((a, b) => rang(a) - rang(b) || (a.groupe?.name ?? '').localeCompare(b.groupe?.name ?? ''));
}
