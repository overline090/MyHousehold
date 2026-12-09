/**
 * Le plugin Santé contre un vrai serveur : activation, boire, pesées,
 * rappels de sport, et surtout ce que chacun voit des autres — rien par
 * défaut, ce qu'on partage, et un enfant suivi par ses adultes.
 *
 *   node --experimental-strip-types scripts/sante-e2e.mts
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

async function inscrire(admin: Api, username: string, prenom: string, statusId: string, naissance: string) {
  const { json } = await admin('POST', '/invites', { statusId });
  await fetch(`${BASE}/api/v1/auth/register`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username, password: MDP, firstName: prenom, lastName: 'Martin', inviteCode: json.code }),
  });
  const api = await connexion(username);
  await api('PATCH', '/users/me', { birthDate: naissance });
  return api;
}

async function main() {
  const marie = await connexion('marie');
  const paul = await inscrire(marie, 'paul', 'Paul', '00000000-0000-4000-8000-000000000002', '1985-03-02');
  const lou = await inscrire(marie, 'lou', 'Lou', '00000000-0000-4000-8000-000000000003', '2014-05-20');
  const ids = Object.fromEntries(((await marie('GET', '/members')).json as any[]).map((m) => [m.firstName, m.id]));

  console.log('Activation');
  verifier('fermé tant que le plugin n’est pas activé', 403, (await marie('GET', '/sante/profile')).statut);
  verifier('le catalogue le propose', true, ((await marie('GET', '/plugins')).json as any[]).some((p) => p.id === 'sante'));
  await marie('PATCH', '/plugins/sante', { enabled: true });
  verifier('ouvert une fois activé', 200, (await marie('GET', '/sante/profile')).statut);

  console.log('Mon profil');
  const p0 = (await marie('GET', '/sante/profile')).json;
  verifier('rien n’est partagé par défaut', [false, false, false], [p0.shareDrinks, p0.shareWeight, p0.shareSport]);
  verifier('pas de repère choisi au départ', null, p0.waterReference);
  verifier('journée 8 h – 21 h, au plus toutes les 1 h 30', [480, 1260, 90], [p0.dayStart, p0.dayEnd, p0.reminderEvery]);
  await marie('PATCH', '/sante/profile', { waterReference: 'FEMME', heightCm: 165 });
  verifier(
    'un poids visé sous un IMC de 18,5 est refusé',
    400,
    (await marie('PATCH', '/sante/profile', { targetKg: 48 })).statut,
  );
  verifier('un poids visé raisonnable est accepté', 60, (await marie('PATCH', '/sante/profile', { targetKg: 60 })).json.targetKg);
  verifier('une journée à l’envers est refusée', 400, (await marie('PATCH', '/sante/profile', { dayStart: 1300 })).statut);
  const pl = (await lou('GET', '/sante/profile')).json;
  verifier('Lou est mineur', [true, 12], [pl.minor, pl.age]);
  verifier('pas d’objectif de poids avant 18 ans', 400, (await lou('PATCH', '/sante/profile', { targetKg: 40 })).statut);

  console.log('Boire, peser, rappels');
  const id = crypto.randomUUID();
  const verre = { id, at: new Date().toISOString(), ml: 250 };
  verifier('un verre ajouté', 250, (await marie('POST', '/sante/drinks', verre)).json.ml);
  verifier('rejoué hors ligne : pas de doublon', id, (await marie('POST', '/sante/drinks', verre)).json.id);
  verifier('le même identifiant pour quelqu’un d’autre est refusé', 409, (await paul('POST', '/sante/drinks', verre)).statut);
  await marie('POST', '/sante/drinks', { at: new Date().toISOString(), ml: 500 });
  verifier('deux boissons aujourd’hui', 2, (await marie('GET', '/sante/drinks')).json.length);
  verifier('on ne supprime pas la boisson d’un autre', 404, (await paul('DELETE', `/sante/drinks/${id}`)).statut);
  verifier('on supprime la sienne', 204, (await marie('DELETE', `/sante/drinks/${id}`)).statut);
  verifier('il en reste une', 1, (await marie('GET', '/sante/drinks')).json.length);
  await marie('POST', '/sante/weighings', { at: new Date().toISOString(), kg: 62.4, waistCm: 74 });
  verifier('une pesée', 62.4, (await marie('GET', '/sante/weighings')).json[0].kg);
  const tous = Array(7).fill('18:30');
  const r = (await marie('POST', '/sante/reminders', { name: 'Course à pied', days: 127, times: tous })).json;
  verifier('un rappel de sport', ['Course à pied', true], [r.name, r.active]);
  verifier('une heure mal écrite est refusée', 400, (await marie('POST', '/sante/reminders', { name: 'x', days: 1, times: Array(7).fill('25:00') })).statut);
  verifier('mis en pause', false, (await marie('PATCH', `/sante/reminders/${r.id}`, { active: false })).json.active);
  await marie('PATCH', `/sante/reminders/${r.id}`, { active: true });

  console.log('Qui voit quoi');
  verifier('Paul ne voit personne', [], (await paul('GET', '/sante/people')).json);
  verifier('ni les données de Marie', 404, (await paul('GET', `/sante/people/${ids.Marie}`)).statut);
  await marie('PATCH', '/sante/profile', { shareDrinks: true });
  const vu = (await paul('GET', '/sante/people')).json;
  verifier('Marie partage ce qu’elle boit', [{ drinks: true, weight: false, sport: false }], vu.map((x: any) => x.sees));
  const m = (await paul('GET', `/sante/people/${ids.Marie}`)).json;
  verifier('Paul voit ce que Marie boit, pas son poids ni ses rappels', [1, null, null], [m.drinks.list.length, m.weight, m.sport]);
  verifier('ni son repère : l’objectif seulement (rappel de sport tous les jours : 1,6 + 0,5 L)', [7, 2100, false], [m.drinks.goals.length, m.drinks.goals[6].goalMl, 'waterReference' in m.drinks]);

  console.log('Les enfants');
  verifier('Paul ne règle aucun enfant', [], (await paul('GET', '/sante/children')).json);
  const enfants = (await marie('GET', '/sante/children')).json;
  verifier('Marie gère les membres : elle voit Lou', ['Lou'], enfants.map((e: any) => e.firstName));
  verifier('Paul ne peut pas régler Lou', 403, (await paul('PUT', `/sante/children/${ids.Lou}`, { drinks: true })).statut);
  const reglee = (await marie('PUT', `/sante/children/${ids.Lou}`, { followers: [ids.Marie, ids.Paul, ids.Lou], drinks: true, weight: true })).json;
  verifier('suivie par Marie et Paul — pas par un enfant', ['Marie', 'Paul'], reglee.followers.map((f: any) => f.firstName).sort());
  verifier('un adulte n’est pas réglable comme un enfant', 400, (await marie('PUT', `/sante/children/${ids.Paul}`, { drinks: true })).statut);
  await lou('POST', '/sante/weighings', { at: new Date().toISOString(), kg: 41.2 });
  await lou('PATCH', '/sante/profile', { heightCm: 152 });
  const vuLou = (await paul('GET', `/sante/people/${ids.Lou}`)).json;
  verifier('Paul suit Lou : boire et la courbe', [true, 1, null], [vuLou.drinks !== null, vuLou.weight.weighings.length, vuLou.sport]);
  verifier('ni taille ni objectif pour un enfant', [null, null], [vuLou.weight.heightCm, vuLou.weight.targetKg]);
  verifier('Lou sait qui le suit et quoi', [['Marie', 'Paul'], true, false, true], (({ followedBy: f }) => [f.followers.map((x: any) => x.firstName).sort(), f.drinks, f.sport, f.weight])((await lou('GET', '/sante/profile')).json));
  verifier('Paul, qui suit Lou, peut maintenant le régler', 200, (await paul('PUT', `/sante/children/${ids.Lou}`, { sport: true })).statut);
  verifier('Lou ne voit pas Marie ni Paul hors partage', ['Marie'], (await lou('GET', '/sante/people')).json.map((x: any) => x.firstName));

  console.log(echecs.length ? `\n${echecs.length} échec(s)` : '\nTout est passé.');
  process.exit(echecs.length ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
