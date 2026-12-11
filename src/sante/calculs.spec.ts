import {
  ageLe,
  attenduA,
  corpulence,
  enRetard,
  imc,
  moyenneDeLaSemaine,
  moyenneGlissante,
  objectifDuJour,
  poidsIdeal,
  poidsMaximum,
  poidsMinimum,
  prevuCeJour,
  prochainRappelEau,
  repereEffectif,
  semainesPourAtteindre,
} from './calculs';

describe('Santé — boire', () => {
  it('prend le repère choisi, et 0,5 L de plus un jour de sport', () => {
    const r = { repere: 'HOMME', objectifMl: null, bonusSport: true };
    expect(objectifDuJour(r, 40, false)).toBe(2000);
    expect(objectifDuJour(r, 40, true)).toBe(2500);
    expect(objectifDuJour({ ...r, bonusSport: false }, 40, true)).toBe(2000);
    expect(
      objectifDuJour({ repere: 'FEMME', objectifMl: null, bonusSport: true }, 40, true),
    ).toBe(2100);
    expect(
      objectifDuJour({ repere: 'PERSO', objectifMl: 1800, bonusSport: false }, 40, false),
    ).toBe(1800);
  });

  it('sans choix : selon l’âge pour un enfant, le repère le plus bas pour un adulte', () => {
    expect(repereEffectif(null, 12)).toBe('AGE');
    expect(repereEffectif(null, 30)).toBe('FEMME');
    expect(repereEffectif(null, null)).toBe('FEMME');
    expect(
      objectifDuJour({ repere: null, objectifMl: null, bonusSport: false }, 6, false),
    ).toBe(1100);
    expect(
      objectifDuJour({ repere: 'AGE', objectifMl: null, bonusSport: false }, 12, false),
    ).toBe(1400);
    expect(
      objectifDuJour({ repere: 'AGE', objectifMl: null, bonusSport: false }, 2, false),
    ).toBe(900);
  });

  it('calcule l’âge en années pleines', () => {
    expect(ageLe('2014-06-10', '2026-06-09')).toBe(11);
    expect(ageLe('2014-06-10', '2026-06-10')).toBe(12);
    expect(ageLe(null, '2026-06-10')).toBeNull();
  });

  it('répartit l’objectif sur la journée', () => {
    // 8 h – 21 h, 2,1 L : à 14 h, on prévoyait un peu moins d’un litre.
    expect(attenduA(2100, 14 * 60, 480, 1260)).toBe(969);
    expect(attenduA(2100, 7 * 60, 480, 1260)).toBe(0);
    expect(attenduA(2100, 22 * 60, 480, 1260)).toBe(2100);
    expect(enRetard(700, 2100, 14 * 60, 480, 1260)).toBe(true);
    expect(enRetard(1000, 2100, 14 * 60, 480, 1260)).toBe(false);
  });

  it('ne rappelle qu’en retard, dans la journée, et pas trop souvent', () => {
    const base = { objectif: 2100, debut: 480, fin: 1260, ecart: 90, dernier: null };
    // 0,70 L bu : le rythme atteint 0,95 L vers 11 h 53 — déjà passé à 14 h, donc maintenant.
    expect(prochainRappelEau({ ...base, bu: 700, maintenant: 840 })).toBe(840);
    // À l’heure : le rappel attend que le rythme dépasse d’un verre.
    expect(prochainRappelEau({ ...base, bu: 1000, maintenant: 840 })).toBe(
      480 + Math.ceil((780 * 1250) / 2100),
    );
    // Le dernier rappel date de 13 h 30 : pas avant 15 h.
    expect(prochainRappelEau({ ...base, bu: 700, maintenant: 840, dernier: 810 })).toBe(
      900,
    );
    // Objectif atteint, ou fin de journée : plus de rappel.
    expect(prochainRappelEau({ ...base, bu: 2100, maintenant: 840 })).toBeNull();
    expect(prochainRappelEau({ ...base, bu: 700, maintenant: 1270 })).toBeNull();
  });
});

describe('Santé — poids', () => {
  it('calcule l’IMC et sa catégorie', () => {
    expect(imc(78.6, 180)).toBeCloseTo(24.26, 2);
    expect(corpulence(24.3)).toBe('NORMALE');
    expect(corpulence(18.4)).toBe('INSUFFISANCE');
    expect(corpulence(25)).toBe('SURPOIDS');
    expect(corpulence(30)).toBe('OBESITE');
  });

  it('ne propose pas de poids visé sous un IMC de 18,5', () => {
    expect(poidsMinimum(180)).toBe(60);
    expect(poidsMinimum(165)).toBe(50.4);
  });

  it('donne le poids de forme : un IMC de 18,5 à 24,9', () => {
    expect(poidsMaximum(180)).toBe(80.6);
    expect(poidsMaximum(165)).toBe(67.7);
  });

  it('propose un poids selon Lorentz, ramené dans la corpulence normale', () => {
    expect(poidsIdeal(180, 'HOMME')).toBe(72.5);
    expect(poidsIdeal(165, 'FEMME')).toBe(59);
    // Il faut le sexe, et une taille d'adulte.
    expect(poidsIdeal(180, null)).toBeNull();
    expect(poidsIdeal(120, 'FEMME')).toBeNull();
  });

  it('estime la durée selon le rythme', () => {
    expect(semainesPourAtteindre(78.6, 75, 'DOUX')).toBe(15);
    expect(semainesPourAtteindre(78.6, 75, 'REGULIER')).toBe(8);
    expect(semainesPourAtteindre(78.6, 75, 'SANS_DATE')).toBeNull();
  });

  it('fait la moyenne de la semaine et la courbe lissée', () => {
    const m = new Date('2026-12-09T08:00:00Z');
    const p = [
      { at: '2026-11-30T07:00:00Z', kg: 80 },
      { at: '2026-12-03T07:00:00Z', kg: 79 },
      { at: '2026-12-06T07:00:00Z', kg: 78.8 },
      { at: '2026-12-09T07:00:00Z', kg: 78.4 },
    ];
    expect(moyenneDeLaSemaine(p, m)).toBeCloseTo(78.73, 2);
    expect(moyenneDeLaSemaine([], m)).toBeNull();
    expect(moyenneGlissante(p).map((x) => Math.round(x * 100) / 100)).toEqual([
      80, 79.5, 79.27, 79.05,
    ]);
  });
});

describe('Santé — rappels de sport', () => {
  it('lit les jours prévus', () => {
    const lmv = 1 | 4 | 16;
    expect(prevuCeJour(lmv, 0)).toBe(true);
    expect(prevuCeJour(lmv, 1)).toBe(false);
    expect(prevuCeJour(lmv, 4)).toBe(true);
  });
});
