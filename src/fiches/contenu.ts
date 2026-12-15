import { z } from 'zod';

/**
 * Le contenu d'une fiche : des pages, faites de blocs. La première page
 * est l'accueil, celle qu'ouvre le QR code ; les autres s'ouvrent par un
 * bloc « choix unique » (chaque choix mène à sa page) ou par un résultat
 * d'un bloc « choix multiples ». Le web et la page des visiteurs lisent la même forme.
 *
 * Tout ce qui vient d'ici s'affiche chez un visiteur qui n'a pas de
 * compte : les textes restent du texte (jamais du HTML), les liens ne
 * mènent qu'à http ou https, et chaque liste a un plafond.
 */

/** L'identifiant d'une page, d'un bloc, d'un choix : court, donné par l'éditeur. */
const ident = z.string().regex(/^[a-z0-9]{1,24}$/);
const texte = (max: number) => z.string().max(max);
const tableau = z.string().uuid().nullable();

/** Une image importée dans la fiche : son nom de fichier, rien d'autre. */
export const NOM_IMAGE = /^[a-z0-9]{8,40}\.webp$/;

const blocTexte = z.object({
  type: z.literal('texte'),
  id: ident,
  titre: texte(120).default(''),
  texte: texte(4000).default(''),
});

const blocAttention = z.object({
  type: z.literal('attention'),
  id: ident,
  niveau: z.enum(['orange', 'rouge']).default('orange'),
  texte: texte(1000).default(''),
});

const blocNumeros = z.object({
  type: z.literal('numeros'),
  id: ident,
  titre: texte(80).default('Numéros utiles'),
  numeros: z
    .array(
      z.object({
        nom: texte(80),
        numero: z
          .string()
          .max(40)
          .regex(/^[0-9+ ().-]*$/),
      }),
    )
    .max(20)
    .default([]),
});

const blocImage = z.object({
  type: z.literal('image'),
  id: ident,
  image: z.string().regex(NOM_IMAGE).nullable().default(null),
  legende: texte(200).default(''),
});

/** Une adresse vers un site : http ou https seulement, ou rien. */
const adresse = z
  .string()
  .max(500)
  .refine((u) => u === '' || /^https?:\/\/[^\s]+$/i.test(u), 'Une adresse http ou https.')
  .default('');

const nomImage = z.string().regex(NOM_IMAGE).nullable().default(null);

const blocLien = z.object({
  type: z.literal('lien'),
  id: ident,
  texte: texte(80).default(''),
  url: adresse,
});

/**
 * Un choix, dans un bloc « choix unique » ou « choix multiples » : une
 * image, un titre, une description, chacun facultatif. Un choix sans image
 * ni titre ne s'affiche pas.
 */
const choix = z.object({
  id: ident,
  image: nomImage,
  titre: texte(80).default(''),
  description: texte(300).default(''),
  /** Ce que lit un lecteur d'écran quand l'image est seule. */
  alt: texte(200).default(''),
});

/** Où mène un choix ou un résultat : une page de la fiche, ou un site. */
const cible = {
  page: ident.nullable().default(null),
  url: adresse,
};

/** Une question, des choix : chacun ouvre sa page (ou un lien) d'un toucher. */
const blocChoixUnique = z.object({
  type: z.literal('choixUnique'),
  id: ident,
  question: texte(160).default(''),
  choix: z
    .array(choix.extend({ vers: z.enum(['page', 'lien']).default('page'), ...cible }))
    .max(30)
    .default([]),
});

/** Ce que propose un résultat : un article du stock, ou une proposition libre (titre, image). */
const proposition = z.object({
  id: ident,
  article: z.string().uuid().nullable().default(null),
  titre: texte(80).default(''),
  note: texte(300).default(''),
  image: nomImage,
});

/**
 * Le visiteur touche un ou plusieurs choix ; un résultat s'affiche quand
 * tous ses choix (`quand`) sont touchés, les combinaisons les plus précises
 * d'abord. Il propose des choses, ou mène à une page ou à un lien.
 */
const blocChoixMultiples = z.object({
  type: z.literal('choixMultiples'),
  id: ident,
  question: texte(160).default(''),
  /** Le tableau du stock où prendre les articles proposés. */
  tableau: tableau.default(null),
  choix: z.array(choix).max(40).default([]),
  resultats: z
    .array(
      z.object({
        id: ident,
        quand: z.array(ident).max(10).default([]),
        /** En haut du résultat, en orange. */
        aSavoir: texte(500).default(''),
        vers: z.enum(['propositions', 'page', 'lien']).default('propositions'),
        ...cible,
        propositions: z.array(proposition).max(20).default([]),
      }),
    )
    .max(60)
    .default([]),
});

const blocScanner = z.object({
  type: z.literal('scanner'),
  id: ident,
  /** Le tableau du stock où chercher le code scanné : la fiche ne montre que lui. */
  tableau: tableau.default(null),
});

const blocWifi = z.object({
  type: z.literal('wifi'),
  id: ident,
  reseau: texte(32).default(''),
  motDePasse: texte(63).default(''),
  securite: z.enum(['WPA', 'WEP', 'nopass']).default('WPA'),
});

export const blocSchema = z.discriminatedUnion('type', [
  blocTexte,
  blocAttention,
  blocNumeros,
  blocImage,
  blocLien,
  blocChoixUnique,
  blocChoixMultiples,
  blocScanner,
  blocWifi,
]);

export const contenuSchema = z
  .object({
    /** L'avertissement « ce n'est pas un avis médical », en bas de chaque page : le foyer le coche. */
    avertissementSante: z.boolean().default(false),
    pages: z
      .array(
        z.object({
          id: ident,
          titre: texte(60),
          blocs: z.array(blocSchema).max(40).default([]),
        }),
      )
      .min(1)
      .max(20),
  })
  .superRefine((contenu, ctx) => {
    const pages = new Set<string>();
    const blocs = new Set<string>();
    contenu.pages.forEach((p, i) => {
      if (pages.has(p.id))
        ctx.addIssue({
          code: 'custom',
          path: ['pages', i, 'id'],
          message: 'Deux pages ont le même identifiant.',
        });
      pages.add(p.id);
      for (const b of p.blocs) {
        if (blocs.has(b.id))
          ctx.addIssue({
            code: 'custom',
            path: ['pages', i],
            message: 'Deux blocs ont le même identifiant.',
          });
        blocs.add(b.id);
        if (b.type === 'choixUnique' || b.type === 'choixMultiples') {
          const ids = b.choix.map((c) => c.id);
          if (new Set(ids).size !== ids.length)
            ctx.addIssue({
              code: 'custom',
              path: ['pages', i],
              message: 'Deux choix ont le même identifiant.',
            });
        }
      }
    });
  });

export type Contenu = z.infer<typeof contenuSchema>;
export type Bloc = z.infer<typeof blocSchema>;
export type BlocChoixMultiples = z.infer<typeof blocChoixMultiples>;

type Brut = Record<string, unknown>;
const objet = (x: unknown): x is Brut =>
  typeof x === 'object' && x !== null && !Array.isArray(x);
const liste = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);
const chaine = (x: unknown): string => (typeof x === 'string' ? x : '');

/**
 * Les fiches d'avant 0.19 : le bloc « symptômes » devient un bloc « choix
 * multiples » (un choix et un résultat par symptôme), les blocs « bouton »
 * qui se suivent deviennent un bloc « choix unique », et l'avertissement
 * santé reste là où il s'affichait tout seul (scanner ou symptômes).
 */
export function migrerContenu(brut: unknown): unknown {
  if (!objet(brut) || !Array.isArray(brut.pages)) return brut;
  const anciennes = brut.pages as unknown[];
  const blocsAnciens = anciennes.flatMap((p) => (objet(p) ? liste(p.blocs) : []));
  const avertissementSante =
    typeof brut.avertissementSante === 'boolean'
      ? brut.avertissementSante
      : blocsAnciens.some(
          (b) => objet(b) && (b.type === 'scanner' || b.type === 'symptomes'),
        );
  const pages = anciennes.map((p) => {
    if (!objet(p) || !Array.isArray(p.blocs)) return p;
    const blocs: unknown[] = [];
    for (const b of p.blocs) {
      if (objet(b) && b.type === 'symptomes') {
        const symptomes = liste(b.symptomes).filter(objet);
        blocs.push({
          type: 'choixMultiples',
          id: b.id,
          question: '',
          tableau: b.tableau ?? null,
          choix: symptomes.map((x) => ({ id: x.id, titre: chaine(x.nom) })),
          resultats: symptomes
            .filter((x) => chaine(x.aSavoir).trim() || liste(x.articles).length)
            .map((x) => ({
              id: x.id,
              quand: [x.id],
              aSavoir: chaine(x.aSavoir),
              vers: 'propositions',
              propositions: liste(x.articles)
                .filter(objet)
                .map((a, i) => ({
                  id: `p${i}`,
                  article: a.article,
                  note: chaine(a.note),
                })),
            })),
        });
      } else if (objet(b) && b.type === 'bouton') {
        const choixDuBouton = {
          id: b.id,
          titre: chaine(b.texte),
          description: chaine(b.sousTexte),
          vers: 'page',
          page: b.page ?? null,
        };
        const avant = blocs.at(-1);
        // Des boutons qui se suivent formaient un menu : ils deviennent les choix d'un même bloc.
        if (
          objet(avant) &&
          avant.type === 'choixUnique' &&
          avant.depuisDesBoutons === true
        )
          (avant.choix as unknown[]).push(choixDuBouton);
        else
          blocs.push({
            type: 'choixUnique',
            id: b.id,
            question: '',
            choix: [choixDuBouton],
            depuisDesBoutons: true,
          });
      } else {
        blocs.push(b);
      }
    }
    for (const b of blocs) if (objet(b)) delete b.depuisDesBoutons;
    return { ...p, blocs };
  });
  return { ...brut, avertissementSante, pages };
}

/** Lire un contenu stocké : il a été validé à l'écriture ; on le relit quand même, la forme peut avoir évolué. */
export function lireContenu(brut: unknown): Contenu {
  const r = contenuSchema.safeParse(migrerContenu(brut));
  return r.success ? r.data : contenuDeDepart();
}

export function tousLesBlocs(contenu: Contenu): Bloc[] {
  return contenu.pages.flatMap((p) => p.blocs);
}

/** Les articles du stock que proposent les résultats des choix : ce que la page publique a besoin de connaître. */
export function articlesCites(contenu: Contenu): string[] {
  const ids = new Set<string>();
  for (const b of tousLesBlocs(contenu)) {
    if (b.type === 'choixMultiples')
      for (const r of b.resultats)
        for (const p of r.propositions) if (p.article) ids.add(p.article);
  }
  return [...ids];
}

export function imagesCitees(contenu: Contenu): string[] {
  const noms = new Set<string>();
  for (const b of tousLesBlocs(contenu)) {
    if (b.type === 'image' && b.image) noms.add(b.image);
    if (b.type === 'choixUnique' || b.type === 'choixMultiples')
      for (const c of b.choix) if (c.image) noms.add(c.image);
    if (b.type === 'choixMultiples')
      for (const r of b.resultats)
        for (const p of r.propositions) if (p.image) noms.add(p.image);
  }
  return [...noms];
}

/** L'avertissement qu'une fiche n'est pas un avis médical, en bas de chaque page : le foyer le coche. */
export function estMedicale(contenu: Contenu): boolean {
  return contenu.avertissementSante;
}

/** Le texte du QR code Wi-Fi, lu par l'appareil photo des téléphones. */
export function texteWifi(
  reseau: string,
  motDePasse: string,
  securite: 'WPA' | 'WEP' | 'nopass',
): string {
  const echapper = (s: string) => s.replace(/([\\;,:"])/g, '\\$1');
  return securite === 'nopass'
    ? `WIFI:T:nopass;S:${echapper(reseau)};;`
    : `WIFI:T:${securite};S:${echapper(reseau)};P:${echapper(motDePasse)};;`;
}

/**
 * Ce que contient une fiche neuve : une page d'accueil vide. Aucun modèle
 * n'est proposé : chacun compose la sienne, bloc par bloc.
 */
export function contenuDeDepart(): Contenu {
  return {
    avertissementSante: false,
    pages: [{ id: 'accueil', titre: 'Accueil', blocs: [] }],
  };
}
