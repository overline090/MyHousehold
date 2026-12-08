import { api } from '../../lib/session.svelte';
import type { CompteAgenda } from './donnees';

/**
 * Les suppressions faites d'un coup chez Google ou sur le serveur CalDAV,
 * qui attendent une réponse : le bandeau les montre sur toutes les pages
 * de leur propriétaire, jusqu'à ce qu'il réponde.
 */
export const alertes = $state<{ comptes: CompteAgenda[] }>({ comptes: [] });

let derniere = 0;

export async function chargerAlertes(forcer = false): Promise<void> {
  // Une lecture par minute au plus : le bandeau n'a pas besoin de mieux.
  if (!forcer && Date.now() - derniere < 60_000) return;
  derniere = Date.now();
  try {
    const comptes = await api<CompteAgenda[]>('/users/me/calendars');
    alertes.comptes = comptes.filter((c) => c.pendingDeletions.length > 0);
  } catch {
    // Le bandeau est un confort : sans réponse, il ne s'affiche pas.
  }
}

export async function repondre(id: string, reponse: 'CONFIRM' | 'KEEP'): Promise<CompteAgenda> {
  const c = await api<CompteAgenda>(`/users/me/calendars/${id}/deletions`, {
    method: 'POST',
    body: JSON.stringify({ answer: reponse }),
  });
  alertes.comptes = alertes.comptes.filter((x) => x.id !== id);
  return c;
}
