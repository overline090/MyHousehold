import { DateTime } from 'luxon';

/**
 * État dérivé d'une tâche longue — un chantier de plusieurs jours. Jamais
 * stocké, comme celui d'une tâche de fond : il dépend du jour qu'il est.
 */
export const LongState = {
  /** Sa date de début n'est pas arrivée. */
  NOT_STARTED: 'NOT_STARTED',
  IN_PROGRESS: 'IN_PROGRESS',
  /** Moins de `LONG_WARN_DAYS` jours avant sa date limite. */
  DUE_SOON: 'DUE_SOON',
  /** Sa date limite est passée et elle n'est pas terminée. */
  OVERDUE: 'OVERDUE',
  FINISHED: 'FINISHED',
} as const;

export type LongStateValue = (typeof LongState)[keyof typeof LongState];

/** Comme pour une tâche ponctuelle : orange une semaine avant la date limite. */
export const LONG_WARN_DAYS = 7;

export interface LongStateInfo {
  status: LongStateValue;
  /** Jours avant la date limite (négatif : en retard). `null` sans date limite. */
  daysLeft: number | null;
}

export function deriveLongState(params: {
  startsOn: string | null;
  dueDate: string | null;
  finishedAt: Date | null;
  today: string;
}): LongStateInfo {
  const { startsOn, dueDate, finishedAt, today } = params;
  const daysLeft = dueDate ? joursEntre(today, dueDate) : null;
  if (finishedAt) return { status: LongState.FINISHED, daysLeft };
  if (startsOn && startsOn > today) return { status: LongState.NOT_STARTED, daysLeft };
  if (daysLeft !== null && daysLeft < 0) return { status: LongState.OVERDUE, daysLeft };
  if (daysLeft !== null && daysLeft <= LONG_WARN_DAYS)
    return { status: LongState.DUE_SOON, daysLeft };
  return { status: LongState.IN_PROGRESS, daysLeft };
}

/** Jours calendaires de `de` à `a` (dates locales AAAA-MM-JJ). */
export function joursEntre(de: string, a: string): number {
  return Math.round(
    DateTime.fromISO(a, { zone: 'UTC' }).diff(
      DateTime.fromISO(de, { zone: 'UTC' }),
      'days',
    ).days,
  );
}

/** Les jours, au fuseau du foyer, où quelqu'un y a travaillé. */
export function joursTravailles(instants: Date[], timezone: string): string[] {
  const jours = new Set(
    instants.map((i) => DateTime.fromJSDate(i, { zone: timezone }).toISODate() ?? ''),
  );
  jours.delete('');
  return [...jours].sort();
}
