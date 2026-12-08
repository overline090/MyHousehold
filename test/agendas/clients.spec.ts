import { ClientCalDav, decouvrir } from '../../src/calendars/caldav';
import { AccesRefuse, Conflit } from '../../src/calendars/fournisseur';
import { adressesGoogle, ClientGoogle, echangerCode } from '../../src/calendars/google';
import { ajouterEvenement, demarrerFauxCalDav, type FauxCalDav } from './faux-caldav';
import { demarrerFauxGoogle, type FauxGoogle } from './faux-google';

const PARIS = 'Europe/Paris';
const DE = new Date('2026-12-01T00:00:00Z');
const A = new Date('2027-03-01T00:00:00Z');
const champs = {
  titre: 'Dentiste — Lou',
  lieu: 'Cabinet Martin',
  debut: new Date('2026-12-10T09:00:00Z'),
  fin: new Date('2026-12-10T09:30:00Z'),
  journee: false,
  prive: false,
};

describe('CalDAV', () => {
  let s: FauxCalDav;
  const ids = { utilisateur: 'marie', motDePasse: 'secret' };
  beforeEach(async () => (s = await demarrerFauxCalDav()));
  afterEach(() => s.fermer());

  it('trouve les agendas depuis l’adresse du serveur seule', async () => {
    const { home } = await decouvrir(s.url, ids);
    expect(home).toBe(`${s.url}/dav/calendars/marie/`);
    const c = new ClientCalDav({ ...ids, home, nom: 'Nextcloud', fuseau: PARIS });
    const agendas = await c.agendas();
    expect(agendas.map((a) => [a.nom, a.couleur, a.ecriture])).toEqual([
      ['Perso', '#7986CB', true],
      ['Travail', '#F4511E', true],
    ]);
  });

  it('dit quand le mot de passe est refusé', async () => {
    await expect(decouvrir(s.url, { ...ids, motDePasse: 'faux' })).rejects.toBeInstanceOf(AccesRefuse);
  });

  it('crée l’agenda dédié, y écrit, relit, réécrit et efface', async () => {
    const { home } = await decouvrir(s.url, ids);
    const c = new ClientCalDav({ ...ids, home, nom: 'Nextcloud', fuseau: PARIS });
    const agenda = await c.creerAgenda('Maison des Dupont');
    expect([...s.agendas.values()].some((a) => a.nom === 'Maison des Dupont')).toBe(true);

    const e1 = await c.ecrire(agenda, null, champs);
    expect(e1.etag).toMatch(/^"e\d+"$/);
    const [lu] = await c.ressources(agenda, DE, A);
    expect(lu).toMatchObject({ ...champs, idDistant: e1.idDistant, etag: e1.etag, repete: false });

    // Sans ETag dans la réponse au PUT, on le demande.
    s.sansEtag.valeur = true;
    const e2 = await c.ecrire(agenda, e1.idDistant, { ...champs, titre: 'Dentiste — Lou (décalé)' });
    expect(e2.idDistant).toBe(e1.idDistant);
    expect(e2.etag).toMatch(/^"e\d+"$/);
    const ics = [...s.agendas.values()].find((a) => a.nom === 'Maison des Dupont')!.ressources.values().next().value!.ics;
    expect(ics).toContain(`UID:${lu.uid}`);

    await expect(c.effacer(agenda, e1.idDistant, '"périmé"')).rejects.toBeInstanceOf(Conflit);
    await c.effacer(agenda, e1.idDistant, e2.etag);
    expect(await c.ressources(agenda, DE, A)).toEqual([]);
  });

  it('déroule les répétitions pour l’import', async () => {
    const { home } = await decouvrir(s.url, ids);
    const c = new ClientCalDav({ ...ids, home, nom: 'Nextcloud', fuseau: PARIS });
    ajouterEvenement(
      s.agendas.get('/dav/calendars/marie/travail/')!,
      '/dav/calendars/marie/travail/r.ics',
      'BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:r\r\nDTSTART;TZID=Europe/Paris:20261207T090000\r\nDTEND;TZID=Europe/Paris:20261207T120000\r\nRRULE:FREQ=WEEKLY;COUNT=3\r\nSUMMARY:Comité\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n',
    );
    const fois = await c.fois(`${home}travail/`, DE, A);
    expect(fois.map((f) => f.cle)).toEqual([
      'r@2026-12-07T08:00:00.000Z',
      'r@2026-12-14T08:00:00.000Z',
      'r@2026-12-21T08:00:00.000Z',
    ]);
  });
});

describe('Google', () => {
  let g: FauxGoogle;
  beforeEach(async () => (g = await demarrerFauxGoogle()));
  afterEach(() => g.fermer());
  const client = { clientId: 'id', clientSecret: 'secret' };

  it('échange le code, lit les agendas, crée l’agenda dédié et y écrit', async () => {
    const adresses = adressesGoogle(g.url);
    const jetons = await echangerCode(adresses, client, 'bon-code', 'http://localhost', 'v');
    expect(jetons.refreshToken).toBe('r-1');
    const c = new ClientGoogle({ adresses, client, jetons, fuseau: PARIS });
    const agendas = await c.agendas();
    expect(agendas.find((a) => a.principal)?.id).toBe('marie@exemple.org');

    const id = await c.creerAgenda('Maison des Dupont');
    const e = await c.ecrire(id, null, { ...champs, journee: true, debut: new Date('2026-12-19T23:00:00Z'), fin: new Date('2026-12-21T23:00:00Z') });
    expect(g.agendas.get(id)!.events.get(e.idDistant)).toMatchObject({ start: { date: '2026-12-20' }, end: { date: '2026-12-22' } });
    const [r] = await c.ressources(id, DE, A);
    expect(r).toMatchObject({ journee: true, debut: new Date('2026-12-19T23:00:00Z'), fin: new Date('2026-12-21T23:00:00Z') });
  });

  it('renouvelle un jeton expiré, et s’arrête net si l’accès est révoqué', async () => {
    const adresses = adressesGoogle(g.url);
    const renouveles: string[] = [];
    const c = new ClientGoogle({
      adresses,
      client,
      jetons: { refreshToken: 'r-1', accessToken: 'vieux', expiresAt: Date.now() + 3_600_000 },
      fuseau: PARIS,
      renouvele: async (j) => {
        renouveles.push(j.accessToken!);
      },
    });
    // Le jeton « vieux » n'est plus bon : un 401, un renouvellement, et ça repart.
    await c.agendas();
    expect(renouveles).toHaveLength(1);
    g.etat.revoque = true;
    g.etat.acces = 'autre';
    await expect(c.agendas()).rejects.toBeInstanceOf(AccesRefuse);
  });
});
