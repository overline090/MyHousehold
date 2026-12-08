import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

/**
 * Un faux Google : le jeton OAuth et l'API Agenda, en mémoire. Un seul
 * jeton d'accès valable à la fois ; un jeton de rafraîchissement
 * « révoqué » répond invalid_grant, comme Google.
 */

export interface EvenementFaux {
  id: string;
  etag: string;
  status?: string;
  summary?: string;
  location?: string;
  visibility?: string;
  transparency?: string;
  start: { date?: string; dateTime?: string };
  end: { date?: string; dateTime?: string };
  recurrence?: string[];
}

export interface AgendaGoogleFaux {
  id: string;
  summary: string;
  backgroundColor: string;
  primary?: boolean;
  accessRole: string;
  events: Map<string, EvenementFaux>;
}

export interface FauxGoogle {
  url: string;
  agendas: Map<string, AgendaGoogleFaux>;
  etat: { acces: string; rafraichissement: string; revoque: boolean; codes: Map<string, string> };
  requetes: string[];
  fermer(): Promise<void>;
}

export async function demarrerFauxGoogle(port = 0): Promise<FauxGoogle> {
  let n = 0;
  const agendas = new Map<string, AgendaGoogleFaux>([
    ['marie@exemple.org', { id: 'marie@exemple.org', summary: 'marie@exemple.org', backgroundColor: '#7986cb', primary: true, accessRole: 'owner', events: new Map() }],
    ['travail-123@group.calendar.google.com', { id: 'travail-123@group.calendar.google.com', summary: 'Travail', backgroundColor: '#f4511e', accessRole: 'owner', events: new Map() }],
    ['fr.french#holiday@group.v.calendar.google.com', { id: 'fr.french#holiday@group.v.calendar.google.com', summary: 'Jours fériés en France', backgroundColor: '#8e24aa', accessRole: 'reader', events: new Map() }],
  ]);
  const etat = { acces: '', rafraichissement: 'r-1', revoque: false, codes: new Map<string, string>() };
  const requetes: string[] = [];

  const serveur: Server = createServer((req, res) => {
    let corps = '';
    req.on('data', (c: Buffer) => (corps += c.toString('utf8')));
    req.on('end', () => {
      const url = new URL(req.url ?? '/', 'http://x');
      const m = req.method ?? 'GET';
      requetes.push(`${m} ${url.pathname}`);
      const json = (code: number, v?: unknown) => {
        res.writeHead(code, { 'content-type': 'application/json' });
        res.end(v === undefined ? '' : JSON.stringify(v));
      };

      // La page de connexion : on accepte d'office, et l'on renvoie vers
      // l'adresse de retour avec un code, comme Google après « Autoriser ».
      if (url.pathname === '/o/oauth2/v2/auth' && m === 'GET') {
        const retour = new URL(url.searchParams.get('redirect_uri') ?? 'http://localhost');
        const code = `code-${++n}`;
        etat.codes.set(code, url.searchParams.get('code_challenge') ?? '');
        retour.searchParams.set('state', url.searchParams.get('state') ?? '');
        retour.searchParams.set('code', code);
        retour.searchParams.set('scope', url.searchParams.get('scope') ?? '');
        res.writeHead(302, { location: retour.toString() });
        res.end();
        return;
      }

      if (url.pathname === '/token' && m === 'POST') {
        const p = new URLSearchParams(corps);
        if (p.get('grant_type') === 'authorization_code') {
          // Le code n'est bon qu'avec le vérificateur PKCE dont il est né : on en garde la trace.
          const code = p.get('code') ?? '';
          if (!etat.codes.has(code) && code !== 'bon-code') return json(400, { error: 'invalid_grant' });
          etat.acces = `a-${++n}`;
          return json(200, {
            access_token: etat.acces,
            expires_in: 3600,
            refresh_token: etat.rafraichissement,
            scope: 'https://www.googleapis.com/auth/calendar.readonly https://www.googleapis.com/auth/calendar.app.created',
          });
        }
        if (etat.revoque || p.get('refresh_token') !== etat.rafraichissement) return json(400, { error: 'invalid_grant' });
        etat.acces = `a-${++n}`;
        return json(200, { access_token: etat.acces, expires_in: 3600 });
      }

      if (req.headers.authorization !== `Bearer ${etat.acces}` || !etat.acces) {
        return json(401, { error: { code: 401, message: 'Invalid Credentials' } });
      }
      const morceaux = url.pathname.replace(/^\/calendar\/v3/, '').split('/').filter(Boolean).map(decodeURIComponent);

      if (morceaux.join('/') === 'users/me/calendarList') {
        return json(200, {
          items: [...agendas.values()].map((a) => ({ id: a.id, summary: a.summary, backgroundColor: a.backgroundColor, primary: a.primary, accessRole: a.accessRole })),
        });
      }
      if (morceaux[0] === 'calendars' && morceaux.length === 1 && m === 'POST') {
        const v = JSON.parse(corps) as { summary: string };
        const id = `mh-${++n}@group.calendar.google.com`;
        agendas.set(id, { id, summary: v.summary, backgroundColor: '#0f766e', accessRole: 'owner', events: new Map() });
        return json(200, { id, summary: v.summary });
      }
      const agenda = agendas.get(morceaux[1] ?? '');
      if (morceaux[0] !== 'calendars' || !agenda) return json(404, { error: { code: 404 } });
      if (morceaux.length === 2 && m === 'DELETE') {
        agendas.delete(agenda.id);
        return json(204);
      }
      if (morceaux[2] !== 'events') return json(404, { error: { code: 404 } });
      if (morceaux.length === 3 && m === 'GET') {
        const de = new Date(url.searchParams.get('timeMin') ?? 0);
        const a = new Date(url.searchParams.get('timeMax') ?? 8.64e15);
        const items = [...agenda.events.values()].filter((e) => {
          const d = new Date(e.start.dateTime ?? `${e.start.date}T00:00:00Z`);
          const f = new Date(e.end.dateTime ?? `${e.end.date}T00:00:00Z`);
          return e.recurrence || (d < a && f > de);
        });
        return json(200, { items });
      }
      if (morceaux.length === 3 && m === 'POST') {
        if (agenda.accessRole !== 'owner') return json(403, { error: { code: 403, errors: [{ reason: 'forbidden' }] } });
        const v = JSON.parse(corps) as EvenementFaux;
        const e = { ...v, id: `ev${++n}`, etag: `"g${n}"` };
        agenda.events.set(e.id, e);
        return json(200, e);
      }
      const ev = agenda.events.get(morceaux[3] ?? '');
      if (!ev) return json(404, { error: { code: 404 } });
      if (m === 'PUT') {
        const v = JSON.parse(corps) as EvenementFaux;
        const e = { ...v, id: ev.id, etag: `"g${++n}"` };
        agenda.events.set(e.id, e);
        return json(200, e);
      }
      if (m === 'DELETE') {
        agenda.events.delete(ev.id);
        return json(204);
      }
      return json(405, {});
    });
  });
  await new Promise<void>((ok) => serveur.listen(port, '127.0.0.1', ok));
  const adresse = serveur.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${adresse.port}`,
    agendas,
    etat,
    requetes,
    fermer: () => new Promise((ok) => serveur.close(() => ok())),
  };
}
