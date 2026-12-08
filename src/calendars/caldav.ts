import { randomUUID } from 'node:crypto';
import { XMLParser } from 'fast-xml-parser';
import { ecrireRessource, lireRessource, occurrences } from './ical';
import {
  AccesRefuse,
  type AgendaDuCompte,
  Conflit,
  type Fois,
  type Fournisseur,
  Introuvable,
  type Recuperer,
  type Ressource,
} from './fournisseur';
import type { Champs } from './rapprochement';

/**
 * Un client CalDAV (RFC 4791) réduit à ce dont on a besoin : trouver les
 * agendas, lire une fenêtre, créer l'agenda dédié, y écrire et y effacer.
 * Testé contre Nextcloud, Baïkal et Radicale par leurs réponses ; un
 * faux serveur rejoue ces réponses dans les tests.
 */

const lecteur = new XMLParser({
  removeNSPrefix: true,
  ignoreAttributes: false,
  attributeNamePrefix: '@',
  parseTagValue: false,
  isArray: (nom) => ['response', 'propstat', 'href', 'comp'].includes(nom),
});

type Noeud = Record<string, unknown>;

function enfant(n: unknown, ...chemin: string[]): unknown {
  let c: unknown = n;
  for (const p of chemin) {
    if (c === null || typeof c !== 'object') return undefined;
    c = (c as Noeud)[p];
  }
  return c;
}

function texteDe(n: unknown): string | null {
  if (typeof n === 'string') return n;
  if (n && typeof n === 'object' && '#text' in n) return String((n as Noeud)['#text']);
  return null;
}

interface Reponse {
  href: string;
  prop: Noeud;
}

/** Les propriétés trouvées (statut 200) de chaque réponse d'un multistatus. */
function reponses(xml: string): Reponse[] {
  const doc = lecteur.parse(xml) as Noeud;
  const liste = (enfant(doc, 'multistatus', 'response') as Noeud[] | undefined) ?? [];
  return liste.map((r) => {
    const href = texteDe((r.href as unknown[])?.[0]) ?? '';
    const prop: Noeud = {};
    for (const ps of (r.propstat as Noeud[] | undefined) ?? []) {
      const statut = texteDe(ps.status) ?? '';
      if (!/ 2\d\d /.test(statut)) continue;
      Object.assign(prop, (ps.prop as Noeud) ?? {});
    }
    return { href: decodeURI(href), prop };
  });
}

function hrefDe(prop: Noeud, nom: string): string | null {
  return texteDe((enfant(prop, nom, 'href') as unknown[] | undefined)?.[0]);
}

function xmlTexte(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function dateCalDav(d: Date): string {
  return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

export interface IdentifiantsCalDav {
  utilisateur: string;
  motDePasse: string;
}

export interface OptionsCalDav extends IdentifiantsCalDav {
  /** Adresse de la collection des agendas (calendar-home-set). */
  home: string;
  nom: string;
  fuseau: string;
  recuperer?: Recuperer;
}

class Http {
  constructor(
    private readonly ids: IdentifiantsCalDav,
    private readonly recuperer: Recuperer,
  ) {}

  async demander(
    methode: string,
    url: string,
    corps?: string,
    entetes: Record<string, string> = {},
  ): Promise<Response> {
    const auth = Buffer.from(`${this.ids.utilisateur}:${this.ids.motDePasse}`).toString('base64');
    let r: Response;
    try {
      r = await this.recuperer(url, {
        method: methode,
        headers: {
          authorization: `Basic ${auth}`,
          ...(corps ? { 'content-type': entetes['content-type'] ?? 'application/xml; charset=utf-8' } : {}),
          ...entetes,
        },
        body: corps,
        signal: AbortSignal.timeout(30_000),
      });
    } catch (e) {
      throw new Error(`Serveur injoignable (${new URL(url).host}) : ${e instanceof Error ? e.message : String(e)}`);
    }
    if (r.status === 401 || r.status === 403) {
      throw new AccesRefuse('Le serveur refuse l’identifiant ou le mot de passe.');
    }
    return r;
  }

  async multistatus(methode: string, url: string, profondeur: '0' | '1', corps: string): Promise<Reponse[]> {
    const r = await this.demander(methode, url, corps, { depth: profondeur });
    if (r.status === 404 || r.status === 410) throw new Introuvable(url);
    if (r.status !== 207) throw new Error(`${methode} ${new URL(url).pathname} : ${r.status}`);
    return reponses(await r.text());
  }
}

const PROPFIND_PRINCIPAL = `<?xml version="1.0" encoding="utf-8"?>
<d:propfind xmlns:d="DAV:"><d:prop><d:current-user-principal/></d:prop></d:propfind>`;

const PROPFIND_HOME = `<?xml version="1.0" encoding="utf-8"?>
<d:propfind xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav"><d:prop><c:calendar-home-set/></d:prop></d:propfind>`;

const PROPFIND_AGENDAS = `<?xml version="1.0" encoding="utf-8"?>
<d:propfind xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav" xmlns:a="http://apple.com/ns/ical/">
<d:prop><d:resourcetype/><d:displayname/><a:calendar-color/><c:supported-calendar-component-set/><d:current-user-privilege-set/></d:prop>
</d:propfind>`;

/**
 * Trouve la collection des agendas à partir de l'adresse du serveur : on
 * essaie l'adresse donnée, puis /.well-known/caldav, puis l'adresse de
 * Nextcloud. Une adresse d'agenda complète marche aussi.
 */
export async function decouvrir(
  serveur: string,
  ids: IdentifiantsCalDav,
  recuperer: Recuperer = fetch,
): Promise<{ home: string }> {
  const http = new Http(ids, recuperer);
  const base = serveur.trim().replace(/\/*$/, '/');
  const origine = new URL(base).origin;
  const essais = [base, `${origine}/.well-known/caldav`, `${origine}/remote.php/dav/`];
  let principal: string | null = null;
  let derniere: unknown = null;
  for (const url of essais) {
    try {
      const [r] = await http.multistatus('PROPFIND', url, '0', PROPFIND_PRINCIPAL);
      const href = r ? hrefDe(r.prop, 'current-user-principal') : null;
      if (href) {
        principal = new URL(href, url).toString();
        break;
      }
    } catch (e) {
      if (e instanceof AccesRefuse) throw e;
      derniere = e;
    }
  }
  if (!principal) {
    throw new Error(
      `Aucun agenda CalDAV trouvé à cette adresse${derniere instanceof Error ? ` (${derniere.message})` : ''}.`,
    );
  }
  const [r] = await http.multistatus('PROPFIND', principal, '0', PROPFIND_HOME);
  const home = r ? hrefDe(r.prop, 'calendar-home-set') : null;
  if (!home) throw new Error('Ce serveur ne dit pas où sont les agendas (calendar-home-set).');
  return { home: new URL(home, principal).toString() };
}

export class ClientCalDav implements Fournisseur {
  readonly nom: string;
  private readonly http: Http;
  /** UID de chaque ressource lue : on le garde en réécrivant par-dessus. */
  private readonly uids = new Map<string, string>();

  constructor(private readonly o: OptionsCalDav) {
    this.nom = o.nom;
    this.http = new Http(o, o.recuperer ?? fetch);
  }

  async agendas(): Promise<AgendaDuCompte[]> {
    const liste = await this.http.multistatus('PROPFIND', this.o.home, '1', PROPFIND_AGENDAS);
    const sortie: AgendaDuCompte[] = [];
    for (const r of liste) {
      const type = r.prop.resourcetype as Noeud | undefined;
      if (!type || !('calendar' in type)) continue;
      const comps = (enfant(r.prop, 'supported-calendar-component-set', 'comp') as Noeud[] | undefined) ?? null;
      if (comps && !comps.some((c) => String(c['@name']).toUpperCase() === 'VEVENT')) continue;
      const privileges = JSON.stringify(r.prop['current-user-privilege-set'] ?? {});
      const url = new URL(r.href, this.o.home).toString();
      const couleur = texteDe(r.prop['calendar-color']);
      sortie.push({
        id: url,
        nom: texteDe(r.prop.displayname) || decodeURIComponent(url.replace(/\/$/, '').split('/').pop() ?? 'Agenda'),
        couleur: couleur ? couleur.slice(0, 7) : null,
        principal: false,
        // Sans liste de droits, on suppose l'écriture possible : le PUT le dira.
        ecriture: !r.prop['current-user-privilege-set'] || /write|all/.test(privileges),
      });
    }
    if (sortie.length > 0) sortie[0].principal = true;
    return sortie;
  }

  private async lire(agendaId: string, de: Date, a: Date): Promise<{ href: string; etag: string | null; ics: string }[]> {
    const corps = `<?xml version="1.0" encoding="utf-8"?>
<c:calendar-query xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav">
<d:prop><d:getetag/><c:calendar-data/></d:prop>
<c:filter><c:comp-filter name="VCALENDAR"><c:comp-filter name="VEVENT">
<c:time-range start="${dateCalDav(de)}" end="${dateCalDav(a)}"/>
</c:comp-filter></c:comp-filter></c:filter>
</c:calendar-query>`;
    const liste = await this.http.multistatus('REPORT', agendaId, '1', corps);
    return liste
      .map((r) => ({
        href: new URL(r.href, agendaId).toString(),
        etag: texteDe(r.prop.getetag),
        ics: texteDe(r.prop['calendar-data']) ?? '',
      }))
      .filter((r) => r.ics.includes('BEGIN:VCALENDAR'));
  }

  async fois(agendaId: string, de: Date, a: Date): Promise<Fois[]> {
    const sortie: Fois[] = [];
    for (const r of await this.lire(agendaId, de, a)) {
      try {
        for (const e of occurrences(r.ics, de, a, this.o.fuseau)) {
          sortie.push({ ...e, cle: e.repete ? `${e.uid}@${e.debut.toISOString()}` : e.uid });
        }
      } catch {
        // Une ressource illisible n'empêche pas de lire les autres.
      }
    }
    return sortie;
  }

  async ressources(agendaId: string, de: Date, a: Date): Promise<Ressource[]> {
    const sortie: Ressource[] = [];
    for (const r of await this.lire(agendaId, de, a)) {
      let e;
      try {
        e = lireRessource(r.ics, this.o.fuseau);
      } catch {
        continue;
      }
      if (!e) continue;
      this.uids.set(r.href, e.uid);
      sortie.push({ ...e, idDistant: r.href, etag: r.etag });
    }
    return sortie;
  }

  async creerAgenda(nom: string): Promise<string> {
    const url = new URL(`myhousehold-${randomUUID().slice(0, 8)}/`, this.o.home).toString();
    const corps = `<?xml version="1.0" encoding="utf-8"?>
<c:mkcalendar xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav"><d:set><d:prop>
<d:displayname>${xmlTexte(nom)}</d:displayname>
<c:supported-calendar-component-set><c:comp name="VEVENT"/></c:supported-calendar-component-set>
</d:prop></d:set></c:mkcalendar>`;
    const r = await this.http.demander('MKCALENDAR', url, corps);
    if (r.status !== 201 && r.status !== 200) {
      throw new Error(`Le serveur n’a pas créé l’agenda « ${nom} » (${r.status}).`);
    }
    return url;
  }

  async supprimerAgenda(agendaId: string): Promise<void> {
    const r = await this.http.demander('DELETE', agendaId);
    if (!r.ok && r.status !== 404 && r.status !== 410) throw new Error(`Suppression de l’agenda : ${r.status}`);
  }

  async ecrire(agendaId: string, idDistant: string | null, champs: Champs) {
    let href = idDistant;
    let uid = href ? this.uids.get(href) : undefined;
    if (!href) {
      uid = `myhousehold-${randomUUID()}`;
      href = new URL(`${uid}.ics`, agendaId).toString();
    } else if (!uid) {
      const lu = await this.http.demander('GET', href);
      uid = lu.ok ? (lireRessource(await lu.text(), this.o.fuseau)?.uid ?? undefined) : undefined;
      uid ??= decodeURIComponent(href.split('/').pop() ?? '').replace(/\.ics$/, '') || `myhousehold-${randomUUID()}`;
    }
    const ics = ecrireRessource(uid, champs, this.o.fuseau, new Date());
    const r = await this.http.demander('PUT', href, ics, {
      'content-type': 'text/calendar; charset=utf-8',
      ...(idDistant ? {} : { 'if-none-match': '*' }),
    });
    if (r.status === 412) throw new Conflit(href);
    if (r.status === 404 || r.status === 410) throw new Introuvable(href);
    if (!r.ok) throw new Error(`Écriture refusée par le serveur (${r.status}).`);
    this.uids.set(href, uid);
    let etag = r.headers.get('etag');
    if (!etag) {
      const [p] = await this.http
        .multistatus('PROPFIND', href, '0', '<?xml version="1.0"?><d:propfind xmlns:d="DAV:"><d:prop><d:getetag/></d:prop></d:propfind>')
        .catch(() => []);
      etag = p ? texteDe(p.prop.getetag) : null;
    }
    return { idDistant: href, etag };
  }

  async effacer(_agendaId: string, idDistant: string, etag: string | null): Promise<void> {
    const r = await this.http.demander('DELETE', idDistant, undefined, etag ? { 'if-match': etag } : {});
    if (r.status === 412) throw new Conflit(idDistant);
    if (!r.ok && r.status !== 404 && r.status !== 410) throw new Error(`Suppression refusée (${r.status}).`);
  }
}
