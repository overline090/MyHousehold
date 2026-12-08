import { EvenementDistant, Geste, rapprocher, RendezVousFoyer, SEUIL_DE_SUPPRESSIONS, Suppressions } from './rapprochement';

const t0 = new Date('2026-12-10T15:30:00Z');
const t1 = new Date('2026-12-10T16:15:00Z');

function rv(cle: string, plus: Partial<RendezVousFoyer> = {}): RendezVousFoyer {
  return { cle, titre: 'Dentiste — Lou', lieu: null, debut: t0, fin: t1, journee: false, prive: false, importe: false, serie: false, ...plus };
}

function ev(idDistant: string, source: RendezVousFoyer | null, plus: Partial<EvenementDistant> = {}): EvenementDistant {
  return {
    idDistant,
    cle: source?.cle ?? null,
    titre: source?.titre ?? 'Kiné',
    lieu: source?.lieu ?? null,
    debut: source?.debut ?? t0,
    fin: source?.fin ?? t1,
    journee: source?.journee ?? false,
    prive: source?.prive ?? false,
    etag: 'e1',
    repete: false,
    modifie: false,
    ...plus,
  };
}

function passer(
  foyer: RendezVousFoyer[],
  distant: EvenementDistant[],
  options: { dejaLa?: string[]; peutModifier?: boolean; prive?: boolean; suppressions?: Suppressions } = {},
) {
  return rapprocher({
    foyer,
    distant,
    dejaLa: new Set(options.dejaLa ?? distant.flatMap((e) => (e.cle ? [e.cle] : []))),
    peutModifier: options.peutModifier ?? true,
    nomDistant: 'Google',
    prive: options.prive ?? false,
    suppressions: options.suppressions,
  });
}

const types = (gestes: Geste[]) => gestes.map((g) => g.type);

describe('rapprochement avec l’agenda dédié', () => {
  it('la première fois, tout le foyer est écrit', () => {
    const r = passer([rv('a'), rv('b')], []);
    expect(r.gestes).toEqual([
      { type: 'ecrire', rv: rv('a'), idDistant: null },
      { type: 'ecrire', rv: rv('b'), idDistant: null },
    ]);
    expect(r.notes).toEqual([{ sorte: 'RECU', texte: '2 rendez-vous du foyer mis à jour dans Google' }]);
  });

  it('rien ne bouge quand les deux côtés sont pareils', () => {
    const r = passer([rv('a')], [ev('g1', rv('a'))]);
    expect(r.gestes).toEqual([]);
    expect(r.notes).toEqual([]);
  });

  it('un changement du foyer est recopié', () => {
    const r = passer([rv('a', { titre: 'Dentiste — Léa' })], [ev('g1', rv('a'))]);
    expect(r.gestes).toEqual([{ type: 'ecrire', rv: rv('a', { titre: 'Dentiste — Léa' }), idDistant: 'g1' }]);
  });

  it('un rendez-vous retiré du foyer est retiré de là-bas', () => {
    expect(passer([], [ev('g1', rv('a'))]).gestes).toEqual([{ type: 'effacer', idDistant: 'g1' }]);
  });

  it('un événement ajouté là-bas devient un rendez-vous du foyer', () => {
    const r = passer([], [ev('g7', null, { titre: 'Kiné — Paul', modifie: true })]);
    expect(r.gestes).toEqual([
      { type: 'creer', idDistant: 'g7', champs: { titre: 'Kiné — Paul', lieu: null, debut: t0, fin: t1, journee: false, prive: false } },
    ]);
    expect(r.notes[0].texte).toBe('« Kiné — Paul » ajouté depuis Google');
  });

  it('privé là-bas, ou par défaut, il est privé au foyer', () => {
    const la = passer([], [ev('g7', null, { modifie: true, prive: true })]).gestes[0];
    const defaut = passer([], [ev('g7', null, { modifie: true })], { prive: true }).gestes[0];
    expect(la.type === 'creer' && la.champs.prive).toBe(true);
    expect(defaut.type === 'creer' && defaut.champs.prive).toBe(true);
  });

  it('un événement répété né là-bas y reste, et une seule fois noté', () => {
    const r = passer([], [ev('g7', null, { titre: 'Piscine', modifie: true, repete: true })]);
    expect(types(r.gestes)).toEqual(['garder']);
    expect(r.notes[0].sorte).toBe('REPETE');
    expect(passer([], [ev('g7', null, { repete: true })]).gestes).toEqual([]);
  });

  it('un changement fait là-bas part au foyer', () => {
    const r = passer([rv('a')], [ev('g1', rv('a'), { titre: 'Dentiste — Lou et Léa', modifie: true })]);
    expect(r.gestes).toEqual([
      { type: 'modifier', cle: 'a', idDistant: 'g1', champs: { titre: 'Dentiste — Lou et Léa', lieu: null, debut: t0, fin: t1, journee: false, prive: false } },
    ]);
  });

  it('un etag changé sans rien de neuf est seulement pris en compte', () => {
    expect(types(passer([rv('a')], [ev('g1', rv('a'), { modifie: true })]).gestes)).toEqual(['garder']);
  });

  it('une fois d’une série changée là-bas est remise comme avant', () => {
    const serie = rv('s@1', { titre: 'Réunion parents', serie: true });
    const r = passer([serie], [ev('g1', serie, { titre: 'Annulée', modifie: true })]);
    expect(r.gestes).toEqual([{ type: 'ecrire', rv: serie, idDistant: 'g1' }]);
    expect(r.notes[0].texte).toContain('série');
  });

  it('sans le droit, un changement est remis et un ajout retiré', () => {
    expect(passer([rv('a')], [ev('g1', rv('a'), { titre: 'Autre', modifie: true })], { peutModifier: false }).gestes).toEqual([
      { type: 'ecrire', rv: rv('a'), idDistant: 'g1' },
    ]);
    const ajout = passer([], [ev('g7', null, { modifie: true })], { peutModifier: false });
    expect(ajout.gestes).toEqual([{ type: 'effacer', idDistant: 'g7' }]);
    expect(ajout.notes[0].sorte).toBe('REMIS');
  });

  it('quelques suppressions faites là-bas partent au foyer', () => {
    const r = passer([rv('a')], [], { dejaLa: ['a'] });
    expect(r.gestes).toEqual([{ type: 'supprimer', rv: rv('a') }]);
  });

  it('beaucoup de suppressions d’un coup attendent une réponse', () => {
    const foyer = Array.from({ length: SEUIL_DE_SUPPRESSIONS + 2 }, (_, i) => rv(`r${i}`));
    const deja = foyer.map((x) => x.cle);
    const attente = passer(foyer, [], { dejaLa: deja });
    expect(attente.gestes).toEqual([]);
    expect(attente.suppressionsEnAttente).toEqual(foyer);

    expect(types(passer(foyer, [], { dejaLa: deja, suppressions: 'CONFIRMEES' }).gestes)).toEqual(foyer.map(() => 'supprimer'));
    expect(passer(foyer, [], { dejaLa: deja, suppressions: 'REFUSEES' }).gestes).toEqual(
      foyer.map((x) => ({ type: 'ecrire', rv: x, idDistant: null })),
    );
  });

  it('une série supprimée là-bas y revient', () => {
    const serie = rv('s@1', { serie: true });
    const r = passer([serie], [], { dejaLa: ['s@1'] });
    expect(r.gestes).toEqual([{ type: 'ecrire', rv: serie, idDistant: null }]);
    expect(r.notes[0].sorte).toBe('REMIS');
  });

  it('un doublon est retiré', () => {
    expect(passer([rv('a')], [ev('g1', rv('a')), ev('g2', rv('a'))]).gestes).toEqual([{ type: 'effacer', idDistant: 'g2' }]);
  });

  it('un rendez-vous déjà écrit et toujours là n’est pas réécrit', () => {
    // Dans dejaLa mais pas encore relu (liste partielle) : ni réécrit ni supprimé deux fois.
    const r = passer([rv('a')], [ev('g1', rv('a'))], { dejaLa: ['a'] });
    expect(r.gestes).toEqual([]);
  });
});
