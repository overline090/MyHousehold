import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';

/**
 * Un faux serveur CalDAV, en mémoire, qui répond comme Nextcloud : la
 * racine ne parle pas DAV, /.well-known/caldav renvoie vers /dav/. Il
 * vérifie l'identifiant, les ETag (If-Match, If-None-Match) et garde
 * tout ce qu'on y écrit. Assez pour tester le client sans vrai compte.
 */

export interface AgendaFaux {
  nom: string;
  couleur: string;
  ressources: Map<string, { ics: string; etag: string }>;
}

export interface FauxCalDav {
  url: string;
  agendas: Map<string, AgendaFaux>;
  /** Le mot de passe accepté ; le changer simule une révocation. */
  motDePasse: { valeur: string };
  /** Ne pas renvoyer d'ETag après un PUT, comme certains serveurs. */
  sansEtag: { valeur: boolean };
  requetes: string[];
  fermer(): Promise<void>;
}

const HOME = '/dav/calendars/marie/';

function lireCorps(req: IncomingMessage): Promise<string> {
  return new Promise((ok) => {
    let s = '';
    req.on('data', (c: Buffer) => (s += c.toString('utf8')));
    req.on('end', () => ok(s));
  });
}

function xml(t: string): string {
  return t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function multistatus(res: ServerResponse, reponses: string[]): void {
  res.writeHead(207, { 'content-type': 'application/xml; charset=utf-8' });
  res.end(
    `<?xml version="1.0"?><d:multistatus xmlns:d="DAV:" xmlns:cal="urn:ietf:params:xml:ns:caldav" xmlns:x1="http://apple.com/ns/ical/">${reponses.join('')}</d:multistatus>`,
  );
}

function reponse(href: string, props: string): string {
  return `<d:response><d:href>${href}</d:href><d:propstat><d:prop>${props}</d:prop><d:status>HTTP/1.1 200 OK</d:status></d:propstat></d:response>`;
}

export async function demarrerFauxCalDav(): Promise<FauxCalDav> {
  let n = 0;
  const etag = () => `"e${++n}"`;
  const agendas = new Map<string, AgendaFaux>([
    [`${HOME}personnel/`, { nom: 'Perso', couleur: '#7986CBFF', ressources: new Map() }],
    [`${HOME}travail/`, { nom: 'Travail', couleur: '#F4511EFF', ressources: new Map() }],
  ]);
  const motDePasse = { valeur: 'secret' };
  const sansEtag = { valeur: false };
  const requetes: string[] = [];

  const serveur: Server = createServer((req, res) => {
    void (async () => {
      const corps = await lireCorps(req);
      const chemin = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
      requetes.push(`${req.method} ${chemin}`);
      const attendu = `Basic ${Buffer.from(`marie:${motDePasse.valeur}`).toString('base64')}`;
      if (req.headers.authorization !== attendu) {
        res.writeHead(401, { 'www-authenticate': 'Basic realm="faux"' });
        res.end();
        return;
      }
      const m = req.method ?? 'GET';

      if (chemin === '/.well-known/caldav') {
        res.writeHead(301, { location: '/dav/' });
        res.end();
        return;
      }
      if (m === 'PROPFIND' && (chemin === '/dav/' || chemin === '/dav')) {
        multistatus(res, [reponse('/dav/', '<d:current-user-principal><d:href>/dav/principals/marie/</d:href></d:current-user-principal>')]);
        return;
      }
      if (m === 'PROPFIND' && chemin === '/dav/principals/marie/') {
        multistatus(res, [reponse(chemin, `<cal:calendar-home-set><d:href>${HOME}</d:href></cal:calendar-home-set>`)]);
        return;
      }
      if (m === 'PROPFIND' && chemin === HOME) {
        const r = [reponse(HOME, '<d:resourcetype><d:collection/></d:resourcetype>')];
        for (const [href, a] of agendas) {
          r.push(
            reponse(
              href.split('/').map(encodeURIComponent).join('/'),
              `<d:resourcetype><d:collection/><cal:calendar/></d:resourcetype><d:displayname>${xml(a.nom)}</d:displayname>` +
                `<x1:calendar-color>${a.couleur}</x1:calendar-color>` +
                `<cal:supported-calendar-component-set><cal:comp name="VEVENT"/><cal:comp name="VTODO"/></cal:supported-calendar-component-set>` +
                `<d:current-user-privilege-set><d:privilege><d:read/></d:privilege><d:privilege><d:write/></d:privilege></d:current-user-privilege-set>`,
            ),
          );
        }
        // Une liste de tâches seule ne doit pas apparaître.
        r.push(
          reponse(
            `${HOME}taches/`,
            '<d:resourcetype><d:collection/><cal:calendar/></d:resourcetype><d:displayname>Tâches</d:displayname><cal:supported-calendar-component-set><cal:comp name="VTODO"/></cal:supported-calendar-component-set>',
          ),
        );
        multistatus(res, r);
        return;
      }
      if (m === 'MKCALENDAR') {
        if (agendas.has(chemin)) {
          res.writeHead(405);
          res.end();
          return;
        }
        const nom = /<d:displayname>([^<]*)<\/d:displayname>/.exec(corps)?.[1] ?? 'Sans nom';
        agendas.set(chemin, { nom, couleur: '#0F766EFF', ressources: new Map() });
        res.writeHead(201);
        res.end();
        return;
      }
      const agenda = agendas.get(chemin);
      if (m === 'REPORT' && agenda) {
        multistatus(
          res,
          [...agenda.ressources].map(([href, r]) =>
            reponse(href, `<d:getetag>${xml(r.etag)}</d:getetag><cal:calendar-data>${xml(r.ics)}</cal:calendar-data>`),
          ),
        );
        return;
      }
      if (m === 'DELETE' && agenda) {
        agendas.delete(chemin);
        res.writeHead(204);
        res.end();
        return;
      }
      const dossier = chemin.slice(0, chemin.lastIndexOf('/') + 1);
      const parent = agendas.get(dossier);
      if (!parent) {
        res.writeHead(404);
        res.end();
        return;
      }
      const actuelle = parent.ressources.get(chemin);
      if (m === 'GET') {
        if (!actuelle) {
          res.writeHead(404);
          res.end();
          return;
        }
        res.writeHead(200, { etag: actuelle.etag, 'content-type': 'text/calendar' });
        res.end(actuelle.ics);
        return;
      }
      if (m === 'PROPFIND') {
        if (!actuelle) {
          res.writeHead(404);
          res.end();
          return;
        }
        multistatus(res, [reponse(chemin, `<d:getetag>${xml(actuelle.etag)}</d:getetag>`)]);
        return;
      }
      const siCorrespond = req.headers['if-match'];
      if ((siCorrespond && siCorrespond !== actuelle?.etag) || (req.headers['if-none-match'] === '*' && actuelle)) {
        res.writeHead(412);
        res.end();
        return;
      }
      if (m === 'PUT') {
        const e = etag();
        parent.ressources.set(chemin, { ics: corps, etag: e });
        res.writeHead(actuelle ? 204 : 201, sansEtag.valeur ? {} : { etag: e });
        res.end();
        return;
      }
      if (m === 'DELETE') {
        if (!actuelle) {
          res.writeHead(404);
          res.end();
          return;
        }
        parent.ressources.delete(chemin);
        res.writeHead(204);
        res.end();
        return;
      }
      res.writeHead(405);
      res.end();
    })();
  });
  await new Promise<void>((ok) => serveur.listen(0, '127.0.0.1', ok));
  const { port } = serveur.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}`,
    agendas,
    motDePasse,
    sansEtag,
    requetes,
    fermer: () => new Promise((ok) => serveur.close(() => ok())),
  };
}

/** Ajoute un événement « fait dans Nextcloud ». */
export function ajouterEvenement(agenda: AgendaFaux, href: string, ics: string, etagValeur = `"x${Math.random()}"`): void {
  agenda.ressources.set(href, { ics, etag: etagValeur });
}
