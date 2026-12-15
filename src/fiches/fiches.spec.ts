import { adressePubliqueUtilisable, cheminDeFiche } from '../network/network.service';
import { cleDeFiche, cleValide, nouveauSlug } from './cle';
import {
  articlesCites,
  contenuDeDepart,
  contenuSchema,
  estMedicale,
  imagesCitees,
  lireContenu,
  texteWifi,
} from './contenu';
import { variantesDuCode } from './fiches.service';

const SECRET = 'x'.repeat(44);
const ID = '01938a6e-0000-7000-8000-000000000001';

describe('La clé d’une fiche', () => {
  it('se recalcule à l’identique : le QR code se réimprime', () => {
    expect(cleDeFiche(SECRET, ID, 0)).toBe(cleDeFiche(SECRET, ID, 0));
    expect(cleDeFiche(SECRET, ID, 0)).toMatch(/^[A-Za-z0-9_-]{22}$/);
  });

  it('change avec « Nouveau QR code », et l’ancienne ne marche plus', () => {
    const ancienne = cleDeFiche(SECRET, ID, 0);
    expect(cleValide(SECRET, ID, 1, ancienne)).toBe(false);
    expect(cleValide(SECRET, ID, 1, cleDeFiche(SECRET, ID, 1))).toBe(true);
  });

  it('refuse l’absence de clé, une clé d’une autre fiche, ou d’un autre serveur', () => {
    expect(cleValide(SECRET, ID, 0, undefined)).toBe(false);
    expect(cleValide(SECRET, ID, 0, '')).toBe(false);
    expect(cleValide(SECRET, ID, 0, cleDeFiche(SECRET, ID.replace(/1$/, '2'), 0))).toBe(
      false,
    );
    expect(cleValide(SECRET, ID, 0, cleDeFiche('y'.repeat(44), ID, 0))).toBe(false);
  });

  it('l’adresse a un identifiant court, sans lettres qui se confondent', () => {
    const slug = nouveauSlug();
    expect(slug).toMatch(/^[a-z2-9]{10}$/);
    expect(slug).not.toMatch(/[lo01]/);
  });
});

describe('Le port des fiches', () => {
  it('laisse passer la page, ses fichiers et sa lecture', () => {
    expect(cheminDeFiche('/f/k4abcdefgh')).toBe(true);
    expect(cheminDeFiche('/assets/fiche-AbC_12.js')).toBe(true);
    expect(cheminDeFiche('/api/v1/public/fiches/k4abcdefgh')).toBe(true);
    expect(cheminDeFiche('/api/v1/public/fiches/k4abcdefgh/scan?bloc=b5&code=123')).toBe(
      true,
    );
  });

  it('ne laisse passer rien d’autre', () => {
    for (const chemin of [
      '/',
      '/index.html',
      '/setup',
      '/api/v1/auth/login',
      '/api/v1/fiches',
      '/assets/../index.html',
      '/f/k4abcdefgh/../../setup',
      '/f/%2e%2e/setup',
      '/health',
    ]) {
      expect(cheminDeFiche(chemin)).toBe(false);
    }
  });

  it('prend l’adresse publique seulement en HTTPS sous un vrai nom', () => {
    expect(adressePubliqueUtilisable('https://maison.dupont.fr')).toBe(true);
    // L'exemple de .env.example n'est pas une vraie adresse.
    expect(adressePubliqueUtilisable('https://household.example.com')).toBe(false);
    expect(adressePubliqueUtilisable('https://192.168.1.20:3443')).toBe(false);
    expect(adressePubliqueUtilisable('http://maison.example.org')).toBe(false);
    expect(adressePubliqueUtilisable('https://serveur.local:3443')).toBe(false);
    expect(adressePubliqueUtilisable('https://localhost')).toBe(false);
  });
});

describe('Le contenu d’une fiche', () => {
  it('part d’une page d’accueil vide, sans modèle', () => {
    const contenu = contenuSchema.parse(contenuDeDepart());
    expect(contenu).toEqual({
      avertissementSante: false,
      pages: [{ id: 'accueil', titre: 'Accueil', blocs: [] }],
    });
    expect(estMedicale(contenu)).toBe(false);
  });

  it('porte l’avertissement santé quand le foyer le coche, pas parce qu’il y a un scanner', () => {
    const blocs = [{ type: 'scanner', id: 'b1', tableau: ID }];
    expect(
      estMedicale(
        contenuSchema.parse({
          avertissementSante: false,
          pages: [{ id: 'a', titre: 'A', blocs }],
        }),
      ),
    ).toBe(false);
    expect(
      estMedicale(
        contenuSchema.parse({
          avertissementSante: true,
          pages: [{ id: 'a', titre: 'A', blocs: [] }],
        }),
      ),
    ).toBe(true);
  });

  it('refuse un choix unique qui mène à un lien qui n’est pas http ou https', () => {
    const bloc = (url: string) => ({
      type: 'choixUnique',
      id: 'b',
      choix: [{ id: 'c', titre: 'Notice', vers: 'lien', url }],
    });
    expect(
      contenuSchema.safeParse({
        pages: [{ id: 'a', titre: 'A', blocs: [bloc('javascript:alert(1)')] }],
      }).success,
    ).toBe(false);
    expect(
      contenuSchema.safeParse({
        pages: [{ id: 'a', titre: 'A', blocs: [bloc('https://exemple.fr/notice.pdf')] }],
      }).success,
    ).toBe(true);
  });

  it('refuse deux choix du même identifiant dans un bloc', () => {
    const bloc = {
      type: 'choixMultiples',
      id: 'b',
      choix: [
        { id: 'c', titre: 'Œufs' },
        { id: 'c', titre: 'Pâtes' },
      ],
    };
    expect(
      contenuSchema.safeParse({ pages: [{ id: 'a', titre: 'A', blocs: [bloc] }] })
        .success,
    ).toBe(false);
  });

  it('refuse un lien qui n’est pas http ou https', () => {
    const r = contenuSchema.safeParse({
      pages: [
        {
          id: 'a',
          titre: 'A',
          blocs: [{ type: 'lien', id: 'b', texte: 'x', url: 'javascript:alert(1)' }],
        },
      ],
    });
    expect(r.success).toBe(false);
  });

  it('refuse deux blocs du même identifiant, un type inconnu, une fiche sans page', () => {
    expect(
      contenuSchema.safeParse({
        pages: [
          {
            id: 'a',
            titre: 'A',
            blocs: [
              { type: 'texte', id: 'b' },
              { type: 'texte', id: 'b' },
            ],
          },
        ],
      }).success,
    ).toBe(false);
    expect(
      contenuSchema.safeParse({
        pages: [{ id: 'a', titre: 'A', blocs: [{ type: 'html', id: 'b' }] }],
      }).success,
    ).toBe(false);
    expect(contenuSchema.safeParse({ pages: [] }).success).toBe(false);
  });

  it('liste les articles du stock et les images que citent les choix', () => {
    const contenu = contenuSchema.parse({
      pages: [
        {
          id: 'a',
          titre: 'A',
          blocs: [
            {
              type: 'choixMultiples',
              id: 's',
              tableau: ID,
              choix: [{ id: 'f', titre: 'Fièvre', image: 'abcdefgh12.webp' }],
              resultats: [
                {
                  id: 'r',
                  quand: ['f'],
                  propositions: [
                    { id: 'p1', article: ID },
                    { id: 'p2', article: ID },
                    { id: 'p3', titre: 'Se reposer', image: 'ijklmnop34.webp' },
                  ],
                },
              ],
            },
            {
              type: 'choixUnique',
              id: 'u',
              choix: [{ id: 'c', image: 'qrstuvwx56.webp', page: 'a' }],
            },
          ],
        },
      ],
    });
    expect(articlesCites(contenu)).toEqual([ID]);
    expect(imagesCitees(contenu).sort()).toEqual([
      'abcdefgh12.webp',
      'ijklmnop34.webp',
      'qrstuvwx56.webp',
    ]);
  });

  it('relit une fiche d’avant : les symptômes deviennent des choix multiples, l’avertissement reste', () => {
    const contenu = lireContenu({
      pages: [
        {
          id: 'a',
          titre: 'A',
          blocs: [
            {
              type: 'symptomes',
              id: 's',
              tableau: ID,
              symptomes: [
                {
                  id: 'f',
                  nom: 'Fièvre',
                  aSavoir: 'Appeler le médecin.',
                  articles: [{ article: ID, note: '1 g' }],
                },
                { id: 't', nom: 'Toux', aSavoir: '', articles: [] },
              ],
            },
          ],
        },
      ],
    });
    expect(contenu.avertissementSante).toBe(true);
    const bloc = contenu.pages[0].blocs[0];
    expect(bloc.type).toBe('choixMultiples');
    if (bloc.type !== 'choixMultiples') return;
    expect(bloc.tableau).toBe(ID);
    expect(bloc.choix.map((c) => c.titre)).toEqual(['Fièvre', 'Toux']);
    // Rien de noté pour la toux : pas de résultat.
    expect(bloc.resultats).toHaveLength(1);
    expect(bloc.resultats[0]).toMatchObject({
      quand: ['f'],
      aSavoir: 'Appeler le médecin.',
      vers: 'propositions',
    });
    expect(bloc.resultats[0].propositions[0]).toMatchObject({ article: ID, note: '1 g' });
  });

  it('relit une fiche d’avant : des boutons qui se suivent deviennent un choix unique', () => {
    const contenu = lireContenu({
      pages: [
        {
          id: 'a',
          titre: 'Accueil',
          blocs: [
            {
              type: 'bouton',
              id: 'b1',
              texte: 'Scanner',
              sousTexte: 'Une boîte',
              page: 'p1',
            },
            { type: 'bouton', id: 'b2', texte: '', sousTexte: '', page: 'p2' },
            { type: 'texte', id: 't', titre: 'Où', texte: 'Salle de bain' },
            { type: 'bouton', id: 'b3', texte: 'Wi-Fi', sousTexte: '', page: 'p3' },
          ],
        },
        { id: 'p1', titre: 'Scanner', blocs: [] },
        { id: 'p2', titre: 'Symptômes', blocs: [] },
        { id: 'p3', titre: 'Wi-Fi', blocs: [] },
      ],
    });
    expect(contenu.avertissementSante).toBe(false);
    const [menu, texte, seul] = contenu.pages[0].blocs;
    expect(menu).toMatchObject({ type: 'choixUnique', id: 'b1' });
    if (menu.type !== 'choixUnique' || seul.type !== 'choixUnique')
      throw new Error('choix unique attendu');
    expect(menu.choix.map((c) => [c.titre, c.description, c.vers, c.page])).toEqual([
      ['Scanner', 'Une boîte', 'page', 'p1'],
      ['', '', 'page', 'p2'],
    ]);
    expect(texte.type).toBe('texte');
    expect(seul.choix.map((c) => c.page)).toEqual(['p3']);
  });

  it('garde l’avertissement que le foyer a choisi, même avec un scanner', () => {
    const contenu = lireContenu({
      avertissementSante: false,
      pages: [
        { id: 'a', titre: 'A', blocs: [{ type: 'scanner', id: 'b', tableau: ID }] },
      ],
    });
    expect(contenu.avertissementSante).toBe(false);
  });

  it('écrit le QR code Wi-Fi en échappant ce qui doit l’être', () => {
    expect(texteWifi('Box;Dupont', 'mot:de"passe', 'WPA')).toBe(
      'WIFI:T:WPA;S:Box\\;Dupont;P:mot\\:de\\"passe;;',
    );
    expect(texteWifi('Invités', '', 'nopass')).toBe('WIFI:T:nopass;S:Invités;;');
  });

  it('retrouve un code écrit en UPC-A ou en EAN-13', () => {
    expect(variantesDuCode('012345678905')).toEqual(['012345678905', '0012345678905']);
    expect(variantesDuCode('0012345678905')).toEqual(['0012345678905', '012345678905']);
    expect(variantesDuCode('3400930000000')).toEqual(['3400930000000']);
  });
});
