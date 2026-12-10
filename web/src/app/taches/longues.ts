import { jourDans } from '../accueil/donnees';
import type { Saisie, Tache } from './donnees';
import { dateEnClair } from './regles';

/**
 * Ce que l'interface dit d'une tâche longue — un chantier de plusieurs
 * jours. L'état vient du serveur ; ici, seulement les mots et les couleurs.
 */

/** Ma saisie du jour, s'il y en a une : « Fait aujourd'hui » se fait une fois par personne et par jour. */
export function maSaisieDuJour(t: Tache, moi: string | undefined, fuseau: string, aujourdHui: string): Saisie | undefined {
  if (!moi) return undefined;
  return t.recentDone?.find(
    (s) => s.completedById === moi && s.completedAt && jourDans(fuseau, new Date(s.completedAt)) === aujourdHui,
  );
}

export function jours(n: number): string {
  return n === 1 ? '1 jour' : `${n} jours`;
}

/** Le temps qui reste, en jours tant qu'on les compte, puis en mois et en années. */
export function duree(n: number): string {
  if (n <= 60) return jours(n);
  if (n < 730) return `${Math.round(n / 30.4)} mois`;
  return `${Math.round(n / 365)} ans`;
}

/** « 1er mars », sans le jour de la semaine. */
export function jourCourt(jour: string, reference?: string): string {
  return dateEnClair(jour, reference).split(' ').slice(1).join(' ');
}

/** La ligne d'état : « Reste 12 jours », « En retard de 2 jours », « Commence le 1er mars »… */
export function etatLongue(t: Tache, aujourdHui: string, fuseau: string): { texte: string; ton: '' | 'orange' | 'rouge' | 'gris' } {
  switch (t.state) {
    case 'NOT_STARTED':
      return { texte: `Commence le ${jourCourt(t.startsOn ?? aujourdHui, aujourdHui)}`, ton: 'gris' };
    case 'FINISHED':
      return {
        texte: t.finishedAt ? `Terminée le ${jourCourt(jourDans(fuseau, new Date(t.finishedAt)), aujourdHui)}` : 'Terminée',
        ton: 'gris',
      };
    case 'OVERDUE': {
      const n = -(t.daysLeft ?? 0);
      return { texte: n === 1 ? 'En retard d’un jour' : `En retard de ${n} jours`, ton: 'rouge' };
    }
    case 'DUE_SOON':
      return { texte: t.daysLeft === 0 ? 'À finir aujourd’hui' : `Reste ${jours(t.daysLeft ?? 0)}`, ton: 'orange' };
    default:
      if (t.daysLeft != null) return { texte: `Reste ${duree(t.daysLeft)}`, ton: '' };
      return { texte: t.workedDays ? `Travaillé ${jours(t.workedDays)}` : 'Pas encore commencée', ton: '' };
  }
}
