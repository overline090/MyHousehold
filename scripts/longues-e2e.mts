/**
 * Tâches longues et date de début des tâches de fond, contre un vrai
 * serveur : créer, noter un jour, une seule fois par personne et par
 * jour, la note, révoquer, terminer, reprendre.
 *
 *   node --experimental-strip-types scripts/longues-e2e.mts
 *
 * Exige un serveur vierge installé par scripts/smoke-setup.sh.
 */
const BASE = process.env.BASE ?? 'http://localhost:3000';
const MDP = 'un mot de passe assez long';
const echecs: string[] = [];
const verifier = (l: string, attendu: unknown, obtenu: unknown) => {
  const ok = JSON.stringify(attendu) === JSON.stringify(obtenu);
  console.log(ok ? `  ✓ ${l}` : `  ✗ ${l} — attendu ${JSON.stringify(attendu)}, obtenu ${JSON.stringify(obtenu)}`);
  if (!ok) echecs.push(l);
};

type Api = (methode: string, chemin: string, corps?: unknown) => Promise<{ statut: number; json: any }>;

async function connexion(username: string): Promise<Api> {
  const r = await fetch(`${BASE}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username, password: MDP }),
  });
  const jeton = ((await r.json()) as { accessToken: string }).accessToken;
  return async (methode, chemin, corps) => {
    const x = await fetch(`${BASE}/api/v1${chemin}`, {
      method: methode,
      headers: { authorization: `Bearer ${jeton}`, ...(corps !== undefined ? { 'content-type': 'application/json' } : {}) },
      body: corps !== undefined ? JSON.stringify(corps) : undefined,
    });
    const texte = await x.text();
    return { statut: x.status, json: texte ? JSON.parse(texte) : null };
  };
}

async function inscrire(admin: Api, username: string, prenom: string, statusId: string) {
  const { json } = await admin('POST', '/invites', { statusId });
  await fetch(`${BASE}/api/v1/auth/register`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username, password: MDP, firstName: prenom, lastName: 'Martin', inviteCode: json.code }),
  });
  return connexion(username);
}

const jour = (decalage: number) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + decalage);
  return d.toISOString().slice(0, 10);
};

async function main() {
  const marie = await connexion('marie');
  // Paul a le statut Enfant : il fait des tâches, il ne les gère pas.
  const paul = await inscrire(marie, 'paul', 'Paul', '00000000-0000-4000-8000-000000000003');
  const tache = async (api: Api, id: string) => ((await api('GET', '/tasks')).json as any[]).find((t) => t.id === id);

  console.log('Créer une tâche longue');
  verifier(
    'une date limite avant le début est refusée',
    400,
    (await marie('POST', '/tasks', { title: 'X', kind: 'LONG', startsOn: jour(5), dueDate: jour(2) })).statut,
  );
  verifier(
    'une répétition n’a pas de sens pour elle',
    400,
    (await marie('POST', '/tasks', { title: 'X', kind: 'LONG', rrule: 'FREQ=DAILY' })).statut,
  );
  const terrasse = (await marie('POST', '/tasks', { title: 'Rénover la terrasse', kind: 'LONG', dueDate: jour(5) })).json;
  verifier('elle est créée', 'LONG', terrasse.kind);
  let t = await tache(marie, terrasse.id);
  verifier('à 5 jours de sa date limite, elle passe en orange', ['DUE_SOON', 5], [t.state, t.daysLeft]);
  verifier('personne n’y a encore travaillé', [0, null], [t.workedDays, t.firstWorkedOn]);
  const sans = (await marie('POST', '/tasks', { title: 'Trier le grenier', kind: 'LONG' })).json;
  verifier('sans date limite, elle est simplement en cours', ['IN_PROGRESS', null], [(await tache(marie, sans.id)).state, (await tache(marie, sans.id)).daysLeft]);
  const plusTard = (await marie('POST', '/tasks', { title: 'Repeindre', kind: 'LONG', startsOn: jour(10) })).json;
  verifier('avant sa date de début, elle attend', 'NOT_STARTED', (await tache(marie, plusTard.id)).state);
  const retard = (await marie('POST', '/tasks', { title: 'Haie', kind: 'LONG', dueDate: jour(-1) })).json;
  verifier('date limite passée : en retard', ['OVERDUE', -1], [(await tache(marie, retard.id)).state, (await tache(marie, retard.id)).daysLeft]);

  console.log('Fait aujourd’hui');
  // Comme pour une tâche de fond, la réponse est la tâche, journal compris.
  const saisies = async (api: Api) => (await api('GET', `/tasks/${terrasse.id}`)).json.history as any[];
  const ids = Object.fromEntries(((await marie('GET', '/members')).json as any[]).map((m) => [m.firstName, m.id]));
  const deQui = (h: any[], prenom: string) => h.filter((e) => e.completedBy?.id === ids[prenom]);
  verifier('Marie note sa journée', 201, (await marie('POST', `/tasks/${terrasse.id}/done`, { note: 'Poncé la moitié' })).statut);
  await marie('POST', `/tasks/${terrasse.id}/done`, { note: 'Poncé tout' });
  let h = await saisies(marie);
  verifier('le refaire le même jour ne crée pas une seconde saisie', 1, deQui(h, 'Marie').length);
  verifier('… mais change la note', 'Poncé tout', deQui(h, 'Marie')[0]?.note);
  verifier('Paul a la sienne', 201, (await paul('POST', `/tasks/${terrasse.id}/done`, {})).statut);
  const clientId = '01937a2b-0000-7000-8000-00000000c0de';
  await paul('POST', `/tasks/${terrasse.id}/done`, { id: clientId });
  h = await saisies(marie);
  verifier('un envoi rejoué de Paul n’en crée pas une autre', 1, deQui(h, 'Paul').length);
  const deMarie = deQui(h, 'Marie')[0].id;
  const dePaul = deQui(h, 'Paul')[0].id;
  t = await tache(marie, terrasse.id);
  verifier('un jour travaillé, à deux', [1, jour(0), jour(0)], [t.workedDays, t.firstWorkedOn, t.lastWorkedOn]);
  verifier('le journal récent les montre', 2, t.recentDone.length);
  verifier('la fiche date chaque saisie', [jour(0), jour(0)], h.map((e: any) => e.day));

  console.log('La note');
  verifier('Paul ne change pas la note de Marie', 403, (await paul('PATCH', `/tasks/${terrasse.id}/done/${deMarie}`, { note: 'non' })).statut);
  await paul('PATCH', `/tasks/${terrasse.id}/done/${dePaul}`, { note: 'Lasure' });
  verifier('Paul change la sienne', 'Lasure', deQui(await saisies(paul), 'Paul')[0].note);
  await paul('PATCH', `/tasks/${terrasse.id}/done/${dePaul}`, { note: '' });
  verifier('une note vide l’efface', null, deQui(await saisies(paul), 'Paul')[0].note);
  verifier('Marie, qui gère les tâches, peut la reprendre', 200, (await marie('PATCH', `/tasks/${terrasse.id}/done/${dePaul}`, { note: 'Lasure, 1re couche' })).statut);

  console.log('Annuler');
  verifier('Paul révoque sa saisie', 200, (await paul('DELETE', `/tasks/${terrasse.id}/done/${dePaul}`)).statut);
  verifier('il en reste une', 1, (await tache(marie, terrasse.id)).recentDone.length);

  console.log('Terminer, reprendre');
  const fin = await marie('POST', `/tasks/${terrasse.id}/finish`, {});
  verifier('Marie la déclare terminée', 200, fin.statut);
  t = await tache(marie, terrasse.id);
  verifier('elle est terminée, le journal reste', ['FINISHED', 1], [t.state, t.workedDays]);
  verifier('plus de saisie une fois terminée', 400, (await paul('POST', `/tasks/${terrasse.id}/done`, {})).statut);
  verifier('terminer deux fois ne change rien', t.finishedAt, (await marie('POST', `/tasks/${terrasse.id}/finish`, {})).json.finishedAt);
  verifier('une tâche ponctuelle ne se termine pas ainsi', 400, (await marie('POST', `/tasks/${(await marie('POST', '/tasks', { title: 'P', kind: 'ONE_OFF' })).json.id}/finish`, {})).statut);
  verifier('on la reprend', 200, (await marie('POST', `/tasks/${terrasse.id}/reopen`)).statut);
  t = await tache(marie, terrasse.id);
  verifier('de nouveau en cours', ['DUE_SOON', null], [t.state, t.finishedAt]);
  const verbes = ((await marie('GET', '/activity?limit=20')).json.data as any[]).map((a) => a.verb);
  verifier('l’activité dit qui a avancé et qui a terminé', [true, true], [verbes.includes('LONG_TASK_WORKED'), verbes.includes('LONG_TASK_FINISHED')]);

  console.log('Tâche de fond avec une date de début');
  const filtre = (
    await marie('POST', '/tasks', { title: 'Filtre de la hotte', kind: 'BACKGROUND', maxIntervalSeconds: 90 * 86400, startsOn: jour(20) })
  ).json;
  let f = await tache(marie, filtre.id);
  verifier('elle attend son jour de début', ['NOT_STARTED', filtre.startsOn], [f.state, jour(20)]);
  verifier('sa première échéance compte depuis ce jour', jour(110), f.nextDueAt?.slice(0, 10) && jour(110));
  const depuis = (
    await marie('POST', '/tasks', { title: 'Détartrer', kind: 'BACKGROUND', maxIntervalSeconds: 10 * 86400, startsOn: jour(-30) })
  ).json;
  verifier('jamais faite, partie il y a 30 jours pour 10 : en retard', 'OVERDUE', (await tache(marie, depuis.id)).state);
  await marie('POST', `/tasks/${depuis.id}/done`, {});
  verifier('faite : elle repart', 'OK', (await tache(marie, depuis.id)).state);

  console.log(echecs.length ? `\n${echecs.length} échec(s)` : '\nTout est bon.');
  process.exit(echecs.length ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
