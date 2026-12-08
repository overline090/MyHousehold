import type { NomIcone } from '../../lib/Icone.svelte';

/** Un agenda lié, tel que le serveur le décrit à son propriétaire. */
export interface CompteAgenda {
  id: string;
  provider: 'GOOGLE' | 'CALDAV' | 'ICS_URL';
  displayName: string;
  accountLabel: string | null;
  server: string | null;
  isActive: boolean;
  activatedAt: string | null;
  lastSyncAt: string | null;
  lastError: string | null;
  lastErrorAt: string | null;
  busyOnly: boolean;
  defaultVisibility: 'HOUSEHOLD' | 'PRIVATE';
  calendars: { id: string; name: string; color: string | null; selected: boolean }[];
  pushEnabled: boolean;
  pushScope: 'PARTICIPATING' | 'ALL';
  pushVisibility: 'HOUSEHOLD' | 'PRIVATE';
  pushCalendarName: string | null;
  householdName: string;
  pendingDeletions: { key: string; title: string }[];
  journal: { kind: string; text: string; at: string }[];
  importedCount: number;
  pushedCount: number;
  scopeCounts?: { PARTICIPATING: number; ALL: number };
}

export interface Reglages {
  selected: string[];
  busyOnly: boolean;
  defaultVisibility: 'HOUSEHOLD' | 'PRIVATE';
  pushEnabled: boolean;
  pushScope: 'PARTICIPATING' | 'ALL';
  pushVisibility: 'HOUSEHOLD' | 'PRIVATE';
}

export interface Essai {
  provider: string;
  days: number;
  import: { total: number; calendars: { name: string; count: number }[]; busyOnly: boolean };
  push: {
    calendarName: string;
    create: boolean;
    count: number;
    examples: { title: string; startAt: string; allDay: boolean }[];
    untouched: string[];
  } | null;
}

/** « Google », ou le nom donné au compte CalDAV : ce que disent les phrases. */
export function nomCourt(c: CompteAgenda): string {
  return c.provider === 'GOOGLE' ? 'Google' : c.displayName;
}

export function sousTitre(c: CompteAgenda): string {
  if (c.provider === 'GOOGLE') return c.accountLabel ?? '';
  return [c.server, c.accountLabel].filter(Boolean).join(' · ');
}

export function ilYA(iso: string): string {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return 'à l’instant';
  if (minutes < 60) return `il y a ${minutes} min`;
  const heures = Math.round(minutes / 60);
  if (heures < 24) return `il y a ${heures} h`;
  return `le ${new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}`;
}

/** « Aujourd’hui, 10:42 », « Hier, 18:05 », « Lundi, 09:12 », « 6 déc., 22:15 ». */
export function moment(iso: string): string {
  const d = new Date(iso);
  const heure = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  const jour = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const ecart = Math.round((jour(new Date()) - jour(d)) / 86_400_000);
  if (ecart === 0) return `Aujourd’hui, ${heure}`;
  if (ecart === 1) return `Hier, ${heure}`;
  if (ecart < 7) {
    const nom = d.toLocaleDateString('fr-FR', { weekday: 'long' });
    return `${nom.charAt(0).toUpperCase()}${nom.slice(1)}, ${heure}`;
  }
  return `${d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}, ${heure}`;
}

/** L'icône d'une ligne des derniers échanges, et si elle demande l'attention. */
export function iconeDuJournal(kind: string): { nom: NomIcone; attention: boolean } {
  switch (kind) {
    case 'ENVOYE':
      return { nom: 'haut', attention: false };
    case 'REMIS':
    case 'ERREUR':
    case 'ATTENTION':
      return { nom: 'attention', attention: true };
    case 'REPETE':
      return { nom: 'repete', attention: true };
    case 'REPRIS':
      return { nom: 'coche', attention: false };
    default:
      return { nom: 'bas', attention: false };
  }
}

export function reglagesDe(c: CompteAgenda): Reglages {
  return {
    selected: c.calendars.filter((x) => x.selected).map((x) => x.id),
    busyOnly: c.busyOnly,
    defaultVisibility: c.defaultVisibility,
    pushEnabled: c.pushEnabled,
    pushScope: c.pushScope,
    pushVisibility: c.pushVisibility,
  };
}
