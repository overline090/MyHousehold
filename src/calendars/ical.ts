import ICAL from 'ical.js';
import { DateTime } from 'luxon';
import type { Champs } from './rapprochement';

/**
 * Lire et écrire l'iCalendar des serveurs CalDAV.
 *
 * Les heures arrivent sous trois formes : en UTC (…Z), avec un TZID
 * (`DTSTART;TZID=Europe/Paris:20261027T190000`), ou « flottantes ». Un TZID
 * IANA est converti par luxon ; un TZID à la Outlook (« W. Europe Standard
 * Time ») par le VTIMEZONE qui l'accompagne ; une heure flottante est lue
 * dans le fuseau du foyer. Une journée entière (VALUE=DATE) reste une date :
 * minuit du foyer, comme les journées entières saisies ici.
 */

export interface EvenementIcs {
  uid: string;
  titre: string;
  lieu: string | null;
  debut: Date;
  fin: Date;
  journee: boolean;
  /** CLASS:PRIVATE ou CONFIDENTIAL. */
  prive: boolean;
  /** TRANSP:TRANSPARENT : affiché « disponible », ne rend pas occupé. */
  libre: boolean;
  annule: boolean;
  /** La ressource porte une répétition, ou une fois modifiée d'une série. */
  repete: boolean;
  /** La page de l'événement chez le fournisseur, si elle est donnée (http ou https). */
  lien: string | null;
}

/** Au-delà, une répétition n'est plus déroulée : un garde-fou, pas une limite d'usage. */
const FOIS_MAX = 2000;

function composant(texte: string): ICAL.Component {
  return new ICAL.Component(ICAL.parse(texte) as unknown[]);
}

function fuseauxDe(cal: ICAL.Component): Map<string, ICAL.Timezone> {
  const m = new Map<string, ICAL.Timezone>();
  for (const vt of cal.getAllSubcomponents('vtimezone')) {
    const tz = new ICAL.Timezone(vt);
    if (tz.tzid) m.set(tz.tzid, tz);
  }
  return m;
}

function fuseauIana(nom: string): boolean {
  return DateTime.local({ zone: nom }).isValid;
}

/** Un instant, depuis une heure iCalendar. */
function instant(t: ICAL.Time, fuseaux: Map<string, ICAL.Timezone>, fuseau: string): Date {
  if (t.isDate) {
    return DateTime.fromObject({ year: t.year, month: t.month, day: t.day }, { zone: fuseau }).toJSDate();
  }
  const mur = { year: t.year, month: t.month, day: t.day, hour: t.hour, minute: t.minute, second: t.second };
  const tzid = (t as unknown as { timezone?: string }).timezone ?? t.zone?.tzid ?? 'floating';
  if (tzid === 'UTC' || tzid === 'Z' || t.zone === ICAL.Timezone.utcTimezone) {
    return new Date(Date.UTC(t.year, t.month - 1, t.day, t.hour, t.minute, t.second));
  }
  if (tzid !== 'floating' && fuseauIana(tzid)) {
    return DateTime.fromObject(mur, { zone: tzid }).toJSDate();
  }
  const vt = fuseaux.get(tzid);
  if (vt) {
    const decalage = vt.utcOffset(t);
    return new Date(Date.UTC(t.year, t.month - 1, t.day, t.hour, t.minute, t.second) - decalage * 1000);
  }
  return DateTime.fromObject(mur, { zone: fuseau }).toJSDate();
}

function texte(c: ICAL.Component, nom: string): string | null {
  const v = c.getFirstPropertyValue(nom);
  if (v === null || v === undefined) return null;
  const s = String(v).trim();
  return s === '' ? null : s;
}

/** Seul un lien http(s) s'ouvre : rien d'autre ne sort d'un agenda distant vers un clic. */
export function lienWeb(v: string | null | undefined): string | null {
  if (!v || v.length > 2000) return null;
  try {
    const u = new URL(v);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : null;
  } catch {
    return null;
  }
}

function lireEvenement(
  ve: ICAL.Component,
  debutT: ICAL.Time,
  finT: ICAL.Time | null,
  fuseaux: Map<string, ICAL.Timezone>,
  fuseau: string,
  repete: boolean,
): EvenementIcs {
  const debut = instant(debutT, fuseaux, fuseau);
  let fin: Date;
  if (finT) {
    fin = instant(finT, fuseaux, fuseau);
  } else {
    const duree = ve.getFirstPropertyValue('duration') as ICAL.Duration | null;
    if (duree) fin = new Date(debut.getTime() + duree.toSeconds() * 1000);
    else if (debutT.isDate) fin = DateTime.fromJSDate(debut, { zone: fuseau }).plus({ days: 1 }).toJSDate();
    else fin = debut;
  }
  if (fin < debut) fin = debut;
  const classe = (texte(ve, 'class') ?? '').toUpperCase();
  return {
    uid: texte(ve, 'uid') ?? '',
    titre: texte(ve, 'summary') ?? '',
    lieu: texte(ve, 'location'),
    debut,
    fin,
    journee: debutT.isDate,
    prive: classe === 'PRIVATE' || classe === 'CONFIDENTIAL',
    libre: (texte(ve, 'transp') ?? '').toUpperCase() === 'TRANSPARENT',
    annule: (texte(ve, 'status') ?? '').toUpperCase() === 'CANCELLED',
    repete,
    lien: lienWeb(texte(ve, 'url')),
  };
}

/**
 * Les fois d'une ressource qui recoupent [de, à[, répétitions déroulées et
 * fois modifiées appliquées. Pour importer « occupé » : chaque fois devient
 * un créneau.
 */
export function occurrences(ressource: string, de: Date, a: Date, fuseau: string): EvenementIcs[] {
  const cal = composant(ressource);
  const fuseaux = fuseauxDe(cal);
  const vevents = cal.getAllSubcomponents('vevent');
  const parUid = new Map<string, { maitre: ICAL.Component | null; exceptions: ICAL.Component[] }>();
  for (const ve of vevents) {
    const uid = texte(ve, 'uid') ?? '';
    const g = parUid.get(uid) ?? { maitre: null, exceptions: [] };
    if (ve.hasProperty('recurrence-id')) g.exceptions.push(ve);
    else g.maitre = ve;
    parUid.set(uid, g);
  }

  const sortie: EvenementIcs[] = [];
  const recoupe = (e: EvenementIcs) =>
    e.debut < a && (e.fin > de || (e.fin.getTime() === e.debut.getTime() && e.debut >= de));

  for (const { maitre, exceptions } of parUid.values()) {
    if (!maitre) {
      // Des fois modifiées sans leur série (un partage partiel) : chacune pour elle.
      for (const ve of exceptions) {
        const ev = new ICAL.Event(ve);
        const e = lireEvenement(ve, ev.startDate, ev.endDate ?? null, fuseaux, fuseau, true);
        if (recoupe(e)) sortie.push(e);
      }
      continue;
    }
    const ev = new ICAL.Event(maitre, { exceptions });
    if (!ev.isRecurring()) {
      const e = lireEvenement(maitre, ev.startDate, maitre.hasProperty('dtend') ? ev.endDate : null, fuseaux, fuseau, exceptions.length > 0);
      if (recoupe(e)) sortie.push(e);
      continue;
    }
    const it = ev.iterator();
    for (let n = 0, t = it.next(); t && n < FOIS_MAX; t = it.next(), n++) {
      const d = ev.getOccurrenceDetails(t);
      const ve = d.item.component;
      const e = lireEvenement(ve, d.startDate, d.endDate, fuseaux, fuseau, true);
      if (e.debut >= a && instant(t, fuseaux, fuseau) >= a) break;
      if (recoupe(e)) sortie.push(e);
    }
  }
  return sortie;
}

/**
 * La ressource telle qu'elle est, pour l'agenda dédié : son événement
 * principal, et s'il se répète. Une série n'y est jamais déroulée : elle
 * reste là-bas, sans aller au foyer.
 */
export function lireRessource(ressource: string, fuseau: string): EvenementIcs | null {
  const cal = composant(ressource);
  const fuseaux = fuseauxDe(cal);
  const vevents = cal.getAllSubcomponents('vevent');
  if (vevents.length === 0) return null;
  const maitre = vevents.find((v) => !v.hasProperty('recurrence-id')) ?? vevents[0];
  const ev = new ICAL.Event(maitre);
  const repete = vevents.length > 1 || maitre.hasProperty('rrule') || maitre.hasProperty('rdate') || maitre.hasProperty('recurrence-id');
  return lireEvenement(maitre, ev.startDate, maitre.hasProperty('dtend') ? ev.endDate : null, fuseaux, fuseau, repete);
}

function echapper(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

/** Les lignes de plus de 75 octets sont repliées, comme l'exige la RFC 5545. */
function plier(ligne: string): string {
  const octets = Buffer.from(ligne, 'utf8');
  if (octets.length <= 75) return ligne;
  const morceaux: string[] = [];
  let courant = '';
  let taille = 0;
  for (const car of ligne) {
    const t = Buffer.byteLength(car, 'utf8');
    const max = morceaux.length === 0 ? 75 : 74;
    if (taille + t > max) {
      morceaux.push(courant);
      courant = '';
      taille = 0;
    }
    courant += car;
    taille += t;
  }
  morceaux.push(courant);
  return morceaux.join('\r\n ');
}

function utc(d: Date): string {
  return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

function jour(d: Date, fuseau: string): string {
  return DateTime.fromJSDate(d, { zone: fuseau }).toFormat('yyyyLLdd');
}

/** Un rendez-vous du foyer, en ressource iCalendar pour l'agenda dédié. */
export function ecrireRessource(uid: string, champs: Champs, fuseau: string, maintenant: Date): string {
  const lignes = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//MyHousehold//Agendas//FR',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${utc(maintenant)}`,
  ];
  if (champs.journee) {
    const fin = champs.fin > champs.debut ? champs.fin : DateTime.fromJSDate(champs.debut, { zone: fuseau }).plus({ days: 1 }).toJSDate();
    lignes.push(`DTSTART;VALUE=DATE:${jour(champs.debut, fuseau)}`, `DTEND;VALUE=DATE:${jour(fin, fuseau)}`);
  } else {
    lignes.push(`DTSTART:${utc(champs.debut)}`, `DTEND:${utc(champs.fin)}`);
  }
  lignes.push(`SUMMARY:${echapper(champs.titre)}`);
  if (champs.lieu) lignes.push(`LOCATION:${echapper(champs.lieu)}`);
  lignes.push(`CLASS:${champs.prive ? 'PRIVATE' : 'PUBLIC'}`, 'END:VEVENT', 'END:VCALENDAR');
  return lignes.map(plier).join('\r\n') + '\r\n';
}
