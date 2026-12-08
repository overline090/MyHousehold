/**
 * Les agendas liés, de bout en bout, contre un vrai serveur et une vraie
 * base, avec un faux Google et un faux Nextcloud : liaison, essai à blanc,
 * import « Indisponible », agenda dédié dans les deux sens, remise en
 * état, suppressions en nombre, révocation, retrait.
 *
 *   node --experimental-strip-types scripts/agendas-e2e.mts
 *
 * Exige un serveur installé (scripts/smoke-setup.sh, compte « marie »)
 * et démarré avec MH_GOOGLE_BASE_URL=http://127.0.0.1:47123 : ce script
 * ouvre le faux Google sur ce port (PORT_GOOGLE pour en changer). À ne
 * lancer que sur une instance de développement.
 */
import { demarrerFauxCalDav } from '../test/agendas/faux-caldav.ts';
import { demarrerFauxGoogle } from '../test/agendas/faux-google.ts';

const BASE = process.env.BASE ?? 'http://localhost:3000';
const API = `${BASE}/api/v1`;
const echecs: string[] = [];
const verifier = (l: string, attendu: unknown, obtenu: unknown) => {
  const ok = JSON.stringify(attendu) === JSON.stringify(obtenu);
  console.log(ok ? `  ✓ ${l}` : `  ✗ ${l} — attendu ${JSON.stringify(attendu)}, obtenu ${JSON.stringify(obtenu)}`);
  if (!ok) echecs.push(l);
};

let jeton = '';
async function api(methode: string, chemin: string, corps?: unknown): Promise<{ status: number; json: any }> {
  const r = await fetch(`${API}${chemin}`, {
    method: methode,
    headers: { authorization: `Bearer ${jeton}`, ...(corps ? { 'content-type': 'application/json' } : {}) },
    body: corps ? JSON.stringify(corps) : undefined,
  });
  const texte = await r.text();
  return { status: r.status, json: texte ? JSON.parse(texte) : null };
}

const jour = (n: number, h: number, m = 0) => {
  const d = new Date();
  d.setUTCHours(h, m, 0, 0);
  d.setUTCDate(d.getUTCDate() + n);
  return d;
};

async function main() {
  const google = await demarrerFauxGoogle(Number(process.env.PORT_GOOGLE ?? 47123));
  const nextcloud = await demarrerFauxCalDav();
  try {
    const login = await fetch(`${API}/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username: 'marie', password: 'un mot de passe assez long' }),
    });
    jeton = ((await login.json()) as { accessToken: string }).accessToken;
    const moi = (await api('GET', '/users/me')).json;

    console.log('Administration › Agendas');
    let etat = (await api('GET', '/admin/calendars/google')).json;
    verifier('Google pas encore configuré, mode « coller »', [false, 'coller'], [etat.configured, etat.mode]);
    verifier('lier Google est refusé tant que rien n’est configuré', 'GOOGLE_NOT_CONFIGURED', (await api('POST', '/users/me/calendars/google/start', {})).json.error?.code);
    etat = (await api('PUT', '/admin/calendars/google', { clientId: 'id-client.apps.googleusercontent.com', clientSecret: 'secret-client' })).json;
    verifier('identifiants enregistrés ici', [true, 'server'], [etat.configured, etat.source]);

    console.log('Lier Google (adresse collée)');
    const depart = (await api('POST', '/users/me/calendars/google/start', {})).json;
    const url = new URL(depart.url);
    verifier('les deux autorisations, et PKCE', [true, 'S256'], [
      url.searchParams.get('scope')?.includes('calendar.app.created'),
      url.searchParams.get('code_challenge_method'),
    ]);
    verifier('un état inconnu est refusé', 'OAUTH_STATE_INVALID', (await api('POST', '/users/me/calendars/google/finish', { url: 'http://localhost/?state=zzz&code=bon-code' })).json.error?.code);
    const lie = await api('POST', '/users/me/calendars/google/finish', { url: `http://localhost/?state=${url.searchParams.get('state')}&code=bon-code&scope=x` });
    verifier('compte lié', 200, lie.status);
    const g = lie.json;
    verifier('le compte, et seul l’agenda principal coché', ['marie@exemple.org', 3, ['marie@exemple.org']], [
      g.accountLabel,
      g.calendars.length,
      g.calendars.filter((c: any) => c.selected).map((c: any) => c.id),
    ]);

    // Ce qu'il y a dans Google
    const principal = google.agendas.get('marie@exemple.org')!;
    const travail = google.agendas.get('travail-123@group.calendar.google.com')!;
    principal.events.set('p1', { id: 'p1', etag: '"1"', summary: 'Psy', visibility: 'private', start: { dateTime: jour(2, 8).toISOString() }, end: { dateTime: jour(2, 9).toISOString() } });
    principal.events.set('p2', { id: 'p2', etag: '"1"', summary: 'Rappel libre', transparency: 'transparent', start: { dateTime: jour(3, 8).toISOString() }, end: { dateTime: jour(3, 9).toISOString() } });
    travail.events.set('t1', { id: 't1', etag: '"1"', summary: 'Comité', location: 'Salle 4', start: { dateTime: jour(4, 13).toISOString() }, end: { dateTime: jour(4, 15).toISOString() } });

    // Ce qu'il y a au foyer
    const dentiste = (await api('POST', '/appointments', { title: 'Dentiste — Lou', startAt: jour(5, 9).toISOString(), endAt: jour(5, 9, 30).toISOString(), attendees: [moi.id] })).json;
    await api('POST', '/appointments', { title: 'Piscine', startAt: jour(1, 17).toISOString(), endAt: jour(1, 18).toISOString(), rrule: 'FREQ=WEEKLY', attendees: [moi.id] });
    await api('POST', '/appointments', { title: 'Courses', startAt: jour(6, 10).toISOString(), endAt: jour(6, 11).toISOString() });

    const reglages = {
      selected: ['marie@exemple.org', 'travail-123@group.calendar.google.com'],
      busyOnly: true,
      defaultVisibility: 'HOUSEHOLD',
      pushEnabled: true,
      pushScope: 'PARTICIPATING',
      pushVisibility: 'HOUSEHOLD',
    };
    console.log('Essai à blanc');
    const detail = (await api('GET', `/users/me/calendars/${g.id}`)).json;
    verifier('les rendez-vous à venir, selon la portée', [14, 15], [detail.scopeCounts.PARTICIPATING, detail.scopeCounts.ALL]);
    const essai = (await api('POST', `/users/me/calendars/${g.id}/trial`, reglages)).json;
    verifier('import : 2 créneaux (le « disponible » ne compte pas)', 2, essai.import.total);
    verifier('envoi : un agenda à créer, 14 rendez-vous', [true, 14], [essai.push.create, essai.push.count]);
    verifier('rien n’a été écrit chez Google', 3, google.agendas.size);
    verifier('rien n’a été écrit au foyer', 0, (await api('GET', `/appointments?from=${jour(0, 0).toISOString().slice(0, 10)}&to=${jour(10, 0).toISOString().slice(0, 10)}`)).json.filter((a: any) => a.source === 'IMPORTED').length);

    console.log('Activer');
    let compte = (await api('PUT', `/users/me/calendars/${g.id}/settings`, reglages)).json;
    const liste = async () => (await api('GET', `/appointments?from=${jour(-1, 0).toISOString().slice(0, 10)}&to=${jour(30, 0).toISOString().slice(0, 10)}`)).json as any[];
    let rdv = await liste();
    const importes = rdv.filter((a) => a.source === 'IMPORTED');
    verifier('2 créneaux importés, en « Indisponible », sans lieu', [2, ['Indisponible'], [null]], [
      importes.length,
      [...new Set(importes.map((a) => a.title))],
      [...new Set(importes.map((a) => a.location))],
    ]);
    const dedie = [...google.agendas.values()].find((a) => a.summary !== 'Travail' && a.id.startsWith('mh-'))!;
    verifier('l’agenda dédié porte le nom du foyer', compte.householdName, dedie?.summary);
    verifier('14 rendez-vous copiés dedans', 14, dedie.events.size);
    verifier('aucun autre agenda touché', [2, 1], [principal.events.size, travail.events.size]);
    verifier('le journal le dit', true, compte.journal.some((e: any) => e.text.includes('en « Indisponible »')));

    console.log('Dans les deux sens');
    const plusTard = jour(7, 16);
    dedie.events.set('k1', { id: 'k1', etag: '"k1"', summary: 'Kiné — Paul', start: { dateTime: plusTard.toISOString() }, end: { dateTime: new Date(plusTard.getTime() + 3_600_000).toISOString() } });
    const evDentiste = [...dedie.events.values()].find((e) => e.summary === 'Dentiste — Lou')!;
    dedie.events.set(evDentiste.id, { ...evDentiste, etag: '"modifie"', summary: 'Dentiste — Lou (Dr Martin)' });
    const evPiscine = [...dedie.events.values()].find((e) => e.summary === 'Piscine')!;
    dedie.events.set(evPiscine.id, { ...evPiscine, etag: '"modifie2"', summary: 'Piscine annulée ?' });
    compte = (await api('POST', `/users/me/calendars/${g.id}/sync`)).json;
    rdv = await liste();
    verifier('ajouté dans Google : arrive au foyer', true, rdv.some((a) => a.title === 'Kiné — Paul' && a.source === 'LOCAL'));
    verifier('changé dans Google : changé au foyer', 'Dentiste — Lou (Dr Martin)', rdv.find((a) => a.appointmentId === dentiste.id)?.title);
    verifier('une fois d’une série : Google remis comme avant', 'Piscine', dedie.events.get(evPiscine.id)?.summary);
    verifier('le journal note les trois', [true, true, true], [
      compte.journal.some((e: any) => e.text === '« Kiné — Paul » ajouté depuis Google'),
      compte.journal.some((e: any) => e.text === '« Dentiste — Lou (Dr Martin) » changé depuis Google'),
      compte.journal.some((e: any) => e.kind === 'REMIS' && e.text.includes('série')),
    ]);

    await api('PATCH', `/appointments/${dentiste.id}`, { startAt: jour(5, 10).toISOString(), endAt: jour(5, 10, 30).toISOString() });
    await api('POST', `/users/me/calendars/${g.id}/sync`);
    verifier('changé au foyer : changé dans Google', jour(5, 10).toISOString(), new Date(dedie.events.get(evDentiste.id)!.start.dateTime!).toISOString());

    console.log('Suppressions');
    dedie.events.delete('k1');
    await api('POST', `/users/me/calendars/${g.id}/sync`);
    verifier('une suppression dans Google : supprimé au foyer', false, (await liste()).some((a) => a.title === 'Kiné — Paul'));
    for (const n of [1, 2, 3, 4]) await api('POST', '/appointments', { title: `Atelier ${n}`, startAt: jour(8 + n, 9).toISOString(), endAt: jour(8 + n, 10).toISOString(), attendees: [moi.id] });
    await api('POST', `/users/me/calendars/${g.id}/sync`);
    for (const e of [...dedie.events.values()]) if (e.summary?.startsWith('Atelier')) dedie.events.delete(e.id);
    compte = (await api('POST', `/users/me/calendars/${g.id}/sync`)).json;
    verifier('4 d’un coup : en attente, rien n’a bougé au foyer', [4, 4], [compte.pendingDeletions.length, (await liste()).filter((a) => a.title.startsWith('Atelier')).length]);
    compte = (await api('POST', `/users/me/calendars/${g.id}/sync`)).json;
    verifier('toujours en attente au passage suivant', 4, compte.pendingDeletions.length);
    compte = (await api('POST', `/users/me/calendars/${g.id}/deletions`, { answer: 'KEEP' })).json;
    verifier('« Les garder » : revenus dans Google', [0, 4], [compte.pendingDeletions.length, [...dedie.events.values()].filter((e) => e.summary?.startsWith('Atelier')).length]);
    for (const e of [...dedie.events.values()]) if (e.summary?.startsWith('Atelier')) dedie.events.delete(e.id);
    await api('POST', `/users/me/calendars/${g.id}/sync`);
    compte = (await api('POST', `/users/me/calendars/${g.id}/deletions`, { answer: 'CONFIRM' })).json;
    verifier('« Supprimer du foyer » : supprimés', [0, 0], [compte.pendingDeletions.length, (await liste()).filter((a) => a.title.startsWith('Atelier')).length]);

    console.log('Les créneaux importés suivent Google');
    travail.events.delete('t1');
    principal.events.set('p1', { ...principal.events.get('p1')!, etag: '"2"', end: { dateTime: jour(2, 10).toISOString() } });
    await api('POST', `/users/me/calendars/${g.id}/sync`);
    rdv = (await liste()).filter((a) => a.source === 'IMPORTED');
    verifier('le supprimé part, le déplacé suit', [1, jour(2, 10).toISOString()], [rdv.length, new Date(rdv[0]?.endAt).toISOString()]);
    verifier('un créneau importé est en lecture seule', 'APPOINTMENT_READ_ONLY', (await api('PATCH', `/appointments/${rdv[0].appointmentId}`, { title: 'x' })).json.error?.code);

    console.log('Nextcloud (CalDAV)');
    verifier('mauvais mot de passe : refusé', 'CALENDAR_AUTH_FAILED', (await api('POST', '/users/me/calendars/caldav', { server: nextcloud.url, username: 'marie', password: 'faux' })).json.error?.code);
    const nc = (await api('POST', '/users/me/calendars/caldav', { server: nextcloud.url, username: 'marie', password: 'secret', displayName: 'Nextcloud' })).json;
    verifier('ses agendas, sans la liste de tâches', ['Perso', 'Travail'], nc.calendars.map((c: any) => c.name));
    let ncCompte = (await api('PUT', `/users/me/calendars/${nc.id}/settings`, { ...reglages, selected: [nc.calendars[0].id], pushScope: 'ALL' })).json;
    const ncDedie = [...nextcloud.agendas.entries()].find(([, a]) => a.nom === ncCompte.householdName);
    verifier('agenda dédié créé par MKCALENDAR', true, Boolean(ncDedie));
    verifier('le foyer copié, créneaux Google compris, sans ceux de ce compte', true, ncDedie![1].ressources.size >= 15);
    const icsDedans = [...ncDedie![1].ressources.values()].map((r) => r.ics).join('\n');
    verifier('un créneau d’un autre agenda dit de qui il est', true, icsDedans.includes('SUMMARY:Indisponible — Marie'));

    nextcloud.motDePasse.valeur = 'nouveau';
    ncCompte = (await api('POST', `/users/me/calendars/${nc.id}/sync`)).json;
    verifier('mot de passe révoqué : en pause, et dit pourquoi', [false, true], [ncCompte.isActive, ncCompte.journal[0].text.includes('pause')]);
    verifier('un mauvais mot de passe ne relance pas', 'CALENDAR_AUTH_FAILED', (await api('PUT', `/users/me/calendars/${nc.id}/password`, { password: 'encore-faux' })).json.error?.code);
    ncCompte = (await api('PUT', `/users/me/calendars/${nc.id}/password`, { password: 'nouveau' })).json;
    verifier('le bon : la synchronisation reprend', true, ncCompte.isActive);

    console.log('Google révoqué, puis retiré');
    google.etat.revoque = true;
    google.etat.acces = 'perime';
    compte = (await api('POST', `/users/me/calendars/${g.id}/sync`)).json;
    verifier('accès révoqué : en pause', false, compte.isActive);
    const autre = (await api('GET', `/users/me/calendars/${g.id}`)).json;
    verifier('rien d’autre ne bouge au foyer', 1, (await liste()).filter((a) => a.source === 'IMPORTED').length + 0 * autre.importedCount);
    const r = await fetch(`${API}/users/me/calendars/${g.id}?removeRemote=true`, { method: 'DELETE', headers: { authorization: `Bearer ${jeton}` } });
    verifier('retiré', 204, r.status);
    verifier('ses créneaux quittent le foyer', 0, (await liste()).filter((a) => a.source === 'IMPORTED').length);
    verifier('plus dans la liste', [nc.id], (await api('GET', '/users/me/calendars')).json.map((c: any) => c.id));
  } finally {
    await google.fermer();
    await nextcloud.fermer();
  }
  console.log(echecs.length === 0 ? '\nTout est bon.' : `\n${echecs.length} échec(s).`);
  process.exit(echecs.length === 0 ? 0 : 1);
}

void main();
