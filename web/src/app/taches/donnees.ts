import { api, toutesLesPages } from '../../lib/session.svelte';
import type { Membre } from '../accueil/donnees';
import type { Repetition } from './regles';

export type Sorte = 'SCHEDULED' | 'BACKGROUND' | 'ONE_OFF' | 'LONG';
export type ModeQui = 'ANYONE' | 'FIXED' | 'ROTATION';

export interface Groupe {
  id: string;
  name: string;
  color: string;
  /** Une icône de la liste, « texte: » et un emoji ou des lettres, ou null. */
  icon?: string | null;
}

/** Une tâche telle que le serveur la décrit, tous types confondus. */
export interface Tache {
  id: string;
  title: string;
  description: string | null;
  kind: Sorte;
  priority: number;
  recurrence: Repetition | null;
  rrule: string | null;
  dueTime: string | null;
  maxIntervalSeconds: number | null;
  warnRatio: number;
  dueDate: string | null;
  assignmentMode: ModeQui;
  assignees: string[];
  isActive: boolean;
  startsOn: string | null;
  endsOn: string | null;
  createdAt: string;
  group: Groupe | null;
  lastDoneAt?: string | null;
  elapsedSeconds?: number | null;
  /** De fond : NEVER_DONE, NOT_STARTED, OK, DUE_SOON, OVERDUE. Longue : NOT_STARTED, IN_PROGRESS, DUE_SOON, OVERDUE, FINISHED. */
  state?: 'NEVER_DONE' | 'NOT_STARTED' | 'OK' | 'IN_PROGRESS' | 'DUE_SOON' | 'OVERDUE' | 'FINISHED';
  nextDueAt?: string | null;
  /** Longue : quand elle a été terminée. */
  finishedAt?: string | null;
  /** Longue : jours avant la date limite, négatif en retard. */
  daysLeft?: number | null;
  workedDays?: number;
  firstWorkedOn?: string | null;
  lastWorkedOn?: string | null;
  /** De fond et longue : les dernières saisies. */
  recentDone?: Saisie[];
}

export interface Saisie {
  id: string;
  completedAt: string | null;
  note: string | null;
  completedById: string | null;
}

export interface Echeance {
  id: string;
  taskId: string;
  scheduledFor: string | null;
  dueAt: string | null;
  status: 'PENDING' | 'DONE' | 'SKIPPED' | 'MISSED';
  completedAt?: string | null;
}

export interface PageTaches {
  taches: Tache[];
  groupes: Groupe[];
  membres: Map<string, Membre>;
  /** La prochaine échéance en attente de chaque tâche datée. */
  prochaines: Map<string, Echeance>;
  /** L'échéance d'aujourd'hui déjà faite, s'il y en a une. */
  faitesAujourdHui: Map<string, Echeance>;
}

export async function chargerTaches(aujourdHui: string, decaler: (j: string, n: number) => string): Promise<PageTaches> {
  const [taches, groupes, membres, echeances] = await Promise.all([
    api<Tache[]>('/tasks'),
    api<Groupe[]>('/task-groups'),
    api<Membre[]>('/members'),
    toutesLesPages<Echeance>(
      `/occurrences?from=${decaler(aujourdHui, -30)}&to=${decaler(aujourdHui, 120)}&limit=500`,
    ),
  ]);
  const prochaines = new Map<string, Echeance>();
  const faitesAujourdHui = new Map<string, Echeance>();
  for (const e of [...echeances.data].sort((a, b) => (a.scheduledFor ?? '').localeCompare(b.scheduledFor ?? ''))) {
    if (e.status === 'PENDING' && !prochaines.has(e.taskId)) prochaines.set(e.taskId, e);
    if (e.status === 'DONE' && e.scheduledFor === aujourdHui) faitesAujourdHui.set(e.taskId, e);
  }
  return { taches, groupes, membres: new Map(membres.map((m) => [m.id, m])), prochaines, faitesAujourdHui };
}
