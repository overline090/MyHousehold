import { deriveLongState, joursEntre, joursTravailles, LongState } from './long-state';

describe('deriveLongState', () => {
  const base = { startsOn: null, dueDate: null, finishedAt: null, today: '2026-03-10' };

  it('est en cours sans date limite', () => {
    expect(deriveLongState(base)).toEqual({
      status: LongState.IN_PROGRESS,
      daysLeft: null,
    });
  });

  it('attend sa date de début', () => {
    expect(deriveLongState({ ...base, startsOn: '2026-03-11' }).status).toBe(
      LongState.NOT_STARTED,
    );
    expect(deriveLongState({ ...base, startsOn: '2026-03-10' }).status).toBe(
      LongState.IN_PROGRESS,
    );
  });

  it('passe en orange sept jours avant la date limite, en rouge après', () => {
    expect(deriveLongState({ ...base, dueDate: '2026-03-18' })).toEqual({
      status: LongState.IN_PROGRESS,
      daysLeft: 8,
    });
    expect(deriveLongState({ ...base, dueDate: '2026-03-17' }).status).toBe(
      LongState.DUE_SOON,
    );
    expect(deriveLongState({ ...base, dueDate: '2026-03-10' })).toEqual({
      status: LongState.DUE_SOON,
      daysLeft: 0,
    });
    expect(deriveLongState({ ...base, dueDate: '2026-03-09' })).toEqual({
      status: LongState.OVERDUE,
      daysLeft: -1,
    });
  });

  it('terminée l’emporte sur tout', () => {
    expect(
      deriveLongState({
        ...base,
        dueDate: '2026-01-01',
        finishedAt: new Date('2026-02-01T10:00:00Z'),
      }).status,
    ).toBe(LongState.FINISHED);
  });
});

describe('joursEntre', () => {
  it('compte les jours calendaires, changement d’heure compris', () => {
    expect(joursEntre('2026-03-28', '2026-03-30')).toBe(2);
    expect(joursEntre('2026-03-30', '2026-03-28')).toBe(-2);
  });
});

describe('joursTravailles', () => {
  it('compte une fois chaque jour local, trié', () => {
    const jours = joursTravailles(
      [
        new Date('2026-03-02T08:00:00Z'),
        new Date('2026-03-01T09:00:00Z'),
        new Date('2026-03-01T17:00:00Z'),
        // 23 h 30 UTC, c'est déjà le 3 à Bruxelles.
        new Date('2026-03-02T23:30:00Z'),
      ],
      'Europe/Brussels',
    );
    expect(jours).toEqual(['2026-03-01', '2026-03-02', '2026-03-03']);
  });
});
