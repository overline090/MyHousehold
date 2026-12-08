/**
 * Les pages « Mes agendas » dans un vrai navigateur, contre un vrai
 * serveur, un faux Google et un faux Nextcloud : configuration Google,
 * liaison par adresse collée, réglages, essai à blanc, activation,
 * CalDAV, bandeau des suppressions, compte en pause. Captures d'écran à
 * l'appui.
 *
 *   node --experimental-strip-types scripts/agendas-web-e2e.mts [dossier-des-captures]
 *
 * Exige un serveur vierge installé par scripts/smoke-setup.sh, démarré
 * avec MH_GOOGLE_BASE_URL=http://127.0.0.1:47123, et Playwright.
 */
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { demarrerFauxCalDav } from '../test/agendas/faux-caldav.ts';
import { demarrerFauxGoogle } from '../test/agendas/faux-google.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE ?? 'http://localhost:3000';
const S = process.argv[2] ?? 'captures-agendas';
mkdirSync(S, { recursive: true });
const echecs: string[] = [];
const verifier = (l: string, attendu: unknown, obtenu: unknown) => {
  const ok = JSON.stringify(attendu) === JSON.stringify(obtenu);
  console.log(ok ? `  ✓ ${l}` : `  ✗ ${l} — attendu ${JSON.stringify(attendu)}, obtenu ${JSON.stringify(obtenu)}`);
  if (!ok) echecs.push(l);
};

const jour = (n: number, h: number) => {
  const d = new Date();
  d.setUTCHours(h, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + n);
  return d;
};

async function main() {
  const google = await demarrerFauxGoogle(47123);
  const nextcloud = await demarrerFauxCalDav();
  const r = await fetch(`${BASE}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'marie', password: 'un mot de passe assez long' }),
  });
  const jeton = ((await r.json()) as { accessToken: string }).accessToken;
  const api = async (methode: string, chemin: string, corps?: unknown) => {
    const x = await fetch(`${BASE}/api/v1${chemin}`, {
      method: methode,
      headers: { authorization: `Bearer ${jeton}`, ...(corps ? { 'content-type': 'application/json' } : {}) },
      body: corps ? JSON.stringify(corps) : undefined,
    });
    const t = await x.text();
    return t ? JSON.parse(t) : null;
  };
  const moi = await api('GET', '/users/me');
  await api('POST', '/appointments', { title: 'Dentiste — Lou', startAt: jour(5, 9).toISOString(), endAt: jour(5, 10).toISOString(), attendees: [moi.id] });
  await api('POST', '/appointments', { title: 'Réunion parents', startAt: jour(7, 17).toISOString(), endAt: jour(7, 18).toISOString(), attendees: [moi.id] });
  await api('POST', '/appointments', { title: 'Piscine', startAt: jour(1, 16).toISOString(), endAt: jour(1, 17).toISOString(), rrule: 'FREQ=WEEKLY', attendees: [moi.id] });
  for (const n of [1, 2, 3, 4]) await api('POST', '/appointments', { title: `Atelier vélo ${n}`, startAt: jour(9 + n, 9).toISOString(), endAt: jour(9 + n, 10).toISOString(), attendees: [moi.id] });
  const principal = google.agendas.get('marie@exemple.org')!;
  principal.summary = 'Perso';
  principal.events.set('p1', { id: 'p1', etag: '"1"', summary: 'Kiné', start: { dateTime: jour(2, 8).toISOString() }, end: { dateTime: jour(2, 9).toISOString() } });
  const travail = google.agendas.get('travail-123@group.calendar.google.com')!;
  for (let i = 0; i < 5; i++) travail.events.set(`t${i}`, { id: `t${i}`, etag: '"1"', summary: 'Réunion', start: { dateTime: jour(i + 1, 12).toISOString() }, end: { dateTime: jour(i + 1, 13).toISOString() } });

  const nav = await chromium.launch();
  const ctx = await nav.newContext({ viewport: { width: 1360, height: 860 }, deviceScaleFactor: 1.5, locale: 'fr-FR', timezoneId: 'Europe/Paris' });
  // Google finit sur « localhost », qui ne répond pas : une page vide, comme dans la vraie vie.
  await ctx.route((u: URL) => u.hostname === 'localhost' && u.port === '', (route: any) => route.fulfill({ status: 200, contentType: 'text/html', body: '<p>Ce site est inaccessible</p>' }));
  const page = await ctx.newPage();
  const erreurs: string[] = [];
  page.on('pageerror', (e: Error) => erreurs.push(String(e)));
  page.on('console', (m: any) => {
    if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) erreurs.push(m.text());
  });
  try {
    await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await page.fill('input[autocomplete=username]', 'marie');
    await page.fill('input[type=password]', 'un mot de passe assez long');
    await page.click('button[type=submit]');
    await page.waitForSelector('nav');

    console.log('Administration › Agendas');
    await page.goto(`${BASE}/administration/agendas`, { waitUntil: 'networkidle' });
    await page.waitForSelector('text=Pas encore configuré');
    await page.screenshot({ path: `${S}/8-admin-google.png` });
    await page.getByLabel('ID client').fill('8125-exemple.apps.googleusercontent.com');
    await page.getByLabel('Code secret du client').fill('secret-du-client');
    await page.click('button:has-text("Enregistrer")');
    await page.waitForSelector('.etq.ok');
    verifier('Google configuré depuis la page', true, await page.isVisible('text=Chacun peut maintenant lier'));

    console.log('Mes agendas, vide, puis lier Google');
    await page.click('button[aria-label="Mon compte"]');
    await page.click('[role=menuitem]:has-text("Mes agendas")');
    await page.waitForSelector('text=Aucun agenda lié.');
    verifier('titre de la page', 'Mes agendas', (await page.textContent('.tete-page h1'))?.trim());
    verifier('l’onglet Agenda n’est pas marqué actif', 0, await page.locator('nav a.actif:has-text("Agenda")').count());
    await page.click('button.ajouter');
    await page.waitForSelector('#titre-lier');
    await page.screenshot({ path: `${S}/2-lier.png` });
    // L'adresse où Google finit : on la lit au passage, que la page s'ouvre ou non.
    const retour = new Promise<string>((ok) =>
      ctx.on('request', (req: any) => {
        const u = new URL(req.url());
        if (u.hostname === 'localhost' && u.port === '' && u.searchParams.has('code')) ok(req.url());
      }),
    );
    const [popup] = await Promise.all([ctx.waitForEvent('page'), page.click('button:has-text("Continuer chez Google")')]);
    const adresse = await Promise.race([retour, new Promise<string>((ok) => setTimeout(() => ok(''), 10_000))]);
    verifier('Google finit sur localhost, avec un code', true, adresse.includes('code='));
    await popup.close();
    await page.waitForSelector('text=Collez-la ici');
    await page.fill('input[placeholder^="http://localhost"]', adresse);
    await page.waitForSelector('text=Adresse reconnue');
    await page.screenshot({ path: `${S}/4-google-coller.png` });
    await page.click('form button[type=submit]:has-text("Continuer")');
    await page.waitForURL(/\/agendas\/[0-9a-f-]{36}$/);
    await page.waitForSelector('text=Vers le foyer');

    console.log('Réglages, essai, activation');
    verifier('seul l’agenda principal est coché', [true, false, false], await page.locator('.case input[type=checkbox]').evaluateAll((l: HTMLInputElement[]) => l.map((x) => x.checked)));
    await page.click('label.case:has-text("Travail")');
    await page.click('input[aria-label="Avec le foyer, dans les deux sens"]');
    await page.screenshot({ path: `${S}/5-reglages.png` });
    await page.click('button:has-text("Voir ce qui va se passer")');
    await page.waitForSelector('#titre-essai');
    verifier('l’essai annonce 6 créneaux', true, await page.isVisible('text=Vers le foyer : 6 événements, en « Indisponible »'));
    verifier('rien d’écrit chez Google avant d’activer', 3, google.agendas.size);
    await page.screenshot({ path: `${S}/6-essai.png` });
    await page.click('button:has-text("Activer la synchronisation")');
    await page.waitForURL(`${BASE}/agendas`);
    await page.waitForSelector('text=À jour');
    verifier('l’agenda dédié est créé', 4, google.agendas.size);
    verifier('les derniers échanges s’affichent', true, await page.isVisible('text=Derniers échanges'));

    console.log('Lier Nextcloud');
    await page.click('button.ajouter');
    await page.click('label.choix:has-text("CalDAV")');
    await page.click('button:has-text("Continuer")');
    await page.getByLabel('Adresse du serveur').fill(nextcloud.url);
    await page.getByLabel('Identifiant').fill('marie');
    await page.getByLabel('Mot de passe d’application').fill('faux');
    await page.click('button:has-text("Vérifier et continuer")');
    await page.waitForSelector('text=refuse cet identifiant');
    await page.getByLabel('Mot de passe d’application').fill('secret');
    await page.screenshot({ path: `${S}/3-caldav.png` });
    await page.click('button:has-text("Vérifier et continuer")');
    await page.waitForURL(/\/agendas\/[0-9a-f-]{36}$/);
    await page.waitForSelector('text=Perso');
    await page.click('button:has-text("Voir ce qui va se passer")');
    await page.click('button:has-text("Activer la synchronisation")');
    await page.waitForURL(`${BASE}/agendas`);

    console.log('Suppressions en nombre');
    const dedie = [...google.agendas.values()].find((a) => a.id.startsWith('mh-'))!;
    for (const e of [...dedie.events.values()]) if (e.summary?.startsWith('Atelier')) dedie.events.delete(e.id);
    const comptes = await api('GET', '/users/me/calendars');
    const g = comptes.find((c: any) => c.provider === 'GOOGLE');
    await api('POST', `/users/me/calendars/${g.id}/sync`);
    await page.goto(`${BASE}/taches`, { waitUntil: 'networkidle' });
    await page.waitForSelector('text=ont disparu d’un coup');
    verifier('le bandeau est sur les autres pages', true, await page.isVisible('text=4 rendez-vous ont disparu d’un coup'));
    await page.goto(`${BASE}/agendas`, { waitUntil: 'networkidle' });
    await page.waitForSelector('.bandeau');
    await page.screenshot({ path: `${S}/7-suppressions.png` });
    await page.click('button:has-text("Les garder")');
    await page.waitForSelector('.bandeau', { state: 'detached' });
    verifier('« Les garder » : revenus dans Google', 4, [...dedie.events.values()].filter((e) => e.summary?.startsWith('Atelier')).length);

    console.log('Nextcloud en pause');
    nextcloud.motDePasse.valeur = 'change';
    const nc = comptes.find((c: any) => c.provider === 'CALDAV');
    await api('POST', `/users/me/calendars/${nc.id}/sync`);
    await page.goto(`${BASE}/agendas`, { waitUntil: 'networkidle' });
    await page.waitForSelector('text=Saisir le mot de passe');
    await page.screenshot({ path: `${S}/1-mes-agendas-clair.png`, fullPage: true });
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.screenshot({ path: `${S}/1-mes-agendas-sombre.png`, fullPage: true });
    await page.emulateMedia({ colorScheme: 'light' });
    await page.click('button:has-text("Saisir le mot de passe")');
    await page.getByLabel('Nouveau mot de passe d’application').fill('change');
    await page.click('button:has-text("Vérifier et reprendre")');
    await page.waitForSelector('text=Saisir le mot de passe', { state: 'detached' });
    verifier('le mot de passe repris relance la synchronisation', 0, await page.locator('section.compte.pause').count());

    await page.setViewportSize({ width: 390, height: 844 });
    await page.reload({ waitUntil: 'networkidle' });
    await page.screenshot({ path: `${S}/telephone.png`, fullPage: true });
    const deborde = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    verifier('rien ne déborde sur téléphone', false, deborde);
    verifier('aucune erreur dans la console', [], erreurs);
  } finally {
    await nav.close();
    await google.fermer();
    await nextcloud.fermer();
  }
  console.log(echecs.length === 0 ? '\nTout est bon.' : `\n${echecs.length} échec(s).`);
  process.exit(echecs.length === 0 ? 0 : 1);
}

void main();
