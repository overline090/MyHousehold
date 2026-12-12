import { ecrireRessource, lienWeb, lireRessource, occurrences } from './ical';

const PARIS = 'Europe/Paris';

function cal(...lignes: string[]): string {
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', ...lignes, 'END:VCALENDAR'].join('\r\n');
}

const WINDOWS_TZ = [
  'BEGIN:VTIMEZONE',
  'TZID:W. Europe Standard Time',
  'BEGIN:STANDARD',
  'DTSTART:16010101T030000',
  'TZOFFSETFROM:+0200',
  'TZOFFSETTO:+0100',
  'RRULE:FREQ=YEARLY;BYDAY=-1SU;BYMONTH=10',
  'END:STANDARD',
  'BEGIN:DAYLIGHT',
  'DTSTART:16010101T020000',
  'TZOFFSETFROM:+0100',
  'TZOFFSETTO:+0200',
  'RRULE:FREQ=YEARLY;BYDAY=-1SU;BYMONTH=3',
  'END:DAYLIGHT',
  'END:VTIMEZONE',
];

const DE = new Date('2026-10-01T00:00:00Z');
const A = new Date('2027-01-01T00:00:00Z');

describe('occurrences', () => {
  it('lit un TZID IANA, en UTC et flottant', () => {
    const r = occurrences(
      cal(
        'BEGIN:VEVENT', 'UID:a', 'DTSTART;TZID=Europe/Paris:20261027T190000', 'DTEND;TZID=Europe/Paris:20261027T200000', 'SUMMARY:Iana', 'END:VEVENT',
        'BEGIN:VEVENT', 'UID:b', 'DTSTART:20261027T190000Z', 'DTEND:20261027T200000Z', 'SUMMARY:Utc', 'END:VEVENT',
        'BEGIN:VEVENT', 'UID:c', 'DTSTART:20261027T190000', 'DTEND:20261027T200000', 'SUMMARY:Flottant', 'END:VEVENT',
      ),
      DE, A, PARIS,
    );
    const par = Object.fromEntries(r.map((e) => [e.titre, e.debut.toISOString()]));
    expect(par).toEqual({
      Iana: '2026-10-27T18:00:00.000Z',
      Utc: '2026-10-27T19:00:00.000Z',
      Flottant: '2026-10-27T18:00:00.000Z',
    });
  });

  it('lit un fuseau Outlook par son VTIMEZONE, des deux côtés du changement d’heure', () => {
    const r = occurrences(
      cal(
        ...WINDOWS_TZ,
        'BEGIN:VEVENT', 'UID:a',
        'DTSTART;TZID=W. Europe Standard Time:20261020T190000',
        'DTEND;TZID=W. Europe Standard Time:20261020T200000',
        'RRULE:FREQ=WEEKLY;COUNT=3', 'SUMMARY:Piscine', 'END:VEVENT',
      ),
      DE, A, PARIS,
    );
    expect(r.map((e) => e.debut.toISOString())).toEqual([
      '2026-10-20T17:00:00.000Z',
      '2026-10-27T18:00:00.000Z',
      '2026-11-03T18:00:00.000Z',
    ]);
    expect(r.every((e) => e.repete)).toBe(true);
  });

  it('applique une fois modifiée et une date exclue', () => {
    const r = occurrences(
      cal(
        'BEGIN:VEVENT', 'UID:a', 'DTSTART;TZID=Europe/Paris:20261005T090000', 'DTEND;TZID=Europe/Paris:20261005T100000',
        'RRULE:FREQ=DAILY;COUNT=4', 'EXDATE;TZID=Europe/Paris:20261006T090000', 'SUMMARY:Cours', 'END:VEVENT',
        'BEGIN:VEVENT', 'UID:a', 'RECURRENCE-ID;TZID=Europe/Paris:20261007T090000',
        'DTSTART;TZID=Europe/Paris:20261007T140000', 'DTEND;TZID=Europe/Paris:20261007T150000', 'SUMMARY:Cours déplacé', 'END:VEVENT',
      ),
      DE, A, PARIS,
    );
    expect(r.map((e) => [e.titre, e.debut.toISOString()])).toEqual([
      ['Cours', '2026-10-05T07:00:00.000Z'],
      ['Cours déplacé', '2026-10-07T12:00:00.000Z'],
      ['Cours', '2026-10-08T07:00:00.000Z'],
    ]);
  });

  it('borne une répétition sans fin à la fenêtre', () => {
    const r = occurrences(
      cal('BEGIN:VEVENT', 'UID:a', 'DTSTART:20200101T080000Z', 'DTEND:20200101T090000Z', 'RRULE:FREQ=WEEKLY', 'SUMMARY:Toujours', 'END:VEVENT'),
      new Date('2026-10-01T00:00:00Z'), new Date('2026-10-29T00:00:00Z'), PARIS,
    );
    expect(r).toHaveLength(4);
  });

  it('garde une journée entière en dates du foyer, fin exclue', () => {
    const [e] = occurrences(
      cal('BEGIN:VEVENT', 'UID:a', 'DTSTART;VALUE=DATE:20261110', 'DTEND;VALUE=DATE:20261112', 'SUMMARY:Congés', 'CLASS:PRIVATE', 'TRANSP:TRANSPARENT', 'END:VEVENT'),
      DE, A, PARIS,
    );
    expect(e.journee).toBe(true);
    expect(e.debut.toISOString()).toBe('2026-11-09T23:00:00.000Z');
    expect(e.fin.toISOString()).toBe('2026-11-11T23:00:00.000Z');
    expect(e.prive).toBe(true);
    expect(e.libre).toBe(true);
  });

  it('écarte ce qui est hors de la fenêtre', () => {
    const r = occurrences(
      cal('BEGIN:VEVENT', 'UID:a', 'DTSTART:20250101T080000Z', 'DTEND:20250101T090000Z', 'SUMMARY:Vieux', 'END:VEVENT'),
      DE, A, PARIS,
    );
    expect(r).toEqual([]);
  });
});

describe('écrire puis relire', () => {
  it('rend les mêmes champs, accents, virgules et lignes longues compris', () => {
    const champs = {
      titre: 'Réunion parents, école; salle 3 — avec un titre assez long pour être replié sur plusieurs lignes',
      lieu: 'École Jules-Ferry\n2e étage',
      debut: new Date('2026-12-10T17:30:00Z'),
      fin: new Date('2026-12-10T19:00:00Z'),
      journee: false,
      prive: true,
    };
    const ics = ecrireRessource('mh-1', champs, PARIS, new Date('2026-12-08T10:00:00Z'));
    expect(ics.split('\r\n').every((l) => Buffer.byteLength(l) <= 75)).toBe(true);
    const e = lireRessource(ics, PARIS)!;
    expect(e).toMatchObject({ uid: 'mh-1', ...champs, repete: false });
  });

  it('rend une journée entière', () => {
    const champs = {
      titre: 'Vacances',
      lieu: null,
      debut: new Date('2026-12-20T23:00:00Z'),
      fin: new Date('2026-12-22T23:00:00Z'),
      journee: true,
      prive: false,
    };
    const ics = ecrireRessource('mh-2', champs, PARIS, new Date());
    expect(ics).toContain('DTSTART;VALUE=DATE:20261221');
    expect(ics).toContain('DTEND;VALUE=DATE:20261223');
    expect(lireRessource(ics, PARIS)).toMatchObject(champs);
  });

  it('voit qu’une ressource se répète', () => {
    const e = lireRessource(
      cal('BEGIN:VEVENT', 'UID:a', 'DTSTART:20261201T080000Z', 'DTEND:20261201T090000Z', 'RRULE:FREQ=DAILY', 'SUMMARY:Tous les jours', 'END:VEVENT'),
      PARIS,
    );
    expect(e?.repete).toBe(true);
  });
});

describe('le lien vers l’événement d’origine', () => {
  it('lit la propriété URL d’un événement', () => {
    const [e] = occurrences(
      cal('BEGIN:VEVENT', 'UID:a', 'DTSTART:20261201T080000Z', 'DTEND:20261201T090000Z', 'SUMMARY:Dentiste',
        'URL:https://agenda.exemple.fr/evenements/a', 'END:VEVENT'),
      DE, A, PARIS,
    );
    expect(e.lien).toBe('https://agenda.exemple.fr/evenements/a');
  });

  it('n’en a pas sans URL', () => {
    const [e] = occurrences(
      cal('BEGIN:VEVENT', 'UID:a', 'DTSTART:20261201T080000Z', 'DTEND:20261201T090000Z', 'END:VEVENT'),
      DE, A, PARIS,
    );
    expect(e.lien).toBeNull();
  });

  it('ne garde que http et https', () => {
    expect(lienWeb('javascript:alert(1)')).toBeNull();
    expect(lienWeb('file:///etc/passwd')).toBeNull();
    expect(lienWeb('pas un lien')).toBeNull();
    expect(lienWeb('https://calendar.google.com/calendar/event?eid=abc')).toBe('https://calendar.google.com/calendar/event?eid=abc');
  });
});
