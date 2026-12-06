import { z } from 'zod';

/**
 * Le contenu d'une fiche : des pages, faites de blocs. La première page
 * est l'accueil, celle qu'ouvre le QR code ; les autres s'ouvrent par un
 * bloc « bouton ». Le web et la page des visiteurs lisent la même forme.
 *
 * Tout ce qui vient d'ici s'affiche chez un visiteur qui n'a pas de
 * compte : les textes restent du texte (jamais du HTML), les liens ne
 * mènent qu'à http ou https, et chaque liste a un plafond.
 */

/** L'identifiant d'une page, d'un bloc, d'un symptôme : court, donné par l'éditeur. */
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
    .array(z.object({ nom: texte(80), numero: z.string().max(40).regex(/^[0-9+ ().-]*$/) }))
    .max(20)
    .default([]),
});

const blocImage = z.object({
  type: z.literal('image'),
  id: ident,
  image: z.string().regex(NOM_IMAGE).nullable().default(null),
  legende: texte(200).default(''),
});

const blocBouton = z.object({
  type: z.literal('bouton'),
  id: ident,
  texte: texte(80).default(''),
  sousTexte: texte(120).default(''),
  /** La page de la fiche qu'il ouvre. */
  page: ident.nullable().default(null),
});

const blocLien = z.object({
  type: z.literal('lien'),
  id: ident,
  texte: texte(80).default(''),
  url: z
    .string()
    .max(500)
    .refine((u) => u === '' || /^https?:\/\/[^\s]+$/i.test(u), 'Une adresse http ou https.')
    .default(''),
});

const blocScanner = z.object({
  type: z.literal('scanner'),
  id: ident,
  /** Le tableau du stock où chercher le code scanné : la fiche ne montre que lui. */
  tableau: tableau.default(null),
});

const blocSymptomes = z.object({
  type: z.literal('symptomes'),
  id: ident,
  tableau: tableau.default(null),
  symptomes: z
    .array(
      z.object({
        id: ident,
        nom: texte(60),
        /** En haut de la page du symptôme, en orange. */
        aSavoir: texte(500).default(''),
        articles: z
          .array(z.object({ article: z.string().uuid(), note: texte(300).default('') }))
          .max(20)
          .default([]),
      }),
    )
    .max(40)
    .default([]),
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
  blocBouton,
  blocLien,
  blocScanner,
  blocSymptomes,
  blocWifi,
]);

export const contenuSchema = z
  .object({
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
      if (pages.has(p.id)) ctx.addIssue({ code: 'custom', path: ['pages', i, 'id'], message: 'Deux pages ont le même identifiant.' });
      pages.add(p.id);
      for (const b of p.blocs) {
        if (blocs.has(b.id)) ctx.addIssue({ code: 'custom', path: ['pages', i], message: 'Deux blocs ont le même identifiant.' });
        blocs.add(b.id);
      }
    });
  });

export type Contenu = z.infer<typeof contenuSchema>;
export type Bloc = z.infer<typeof blocSchema>;
export type BlocSymptomes = z.infer<typeof blocSymptomes>;

/** Lire un contenu stocké : il a été validé à l'écriture ; on le relit quand même, la forme peut avoir évolué. */
export function lireContenu(brut: unknown): Contenu {
  const r = contenuSchema.safeParse(brut);
  return r.success ? r.data : { pages: [{ id: 'accueil', titre: 'Accueil', blocs: [] }] };
}

export function tousLesBlocs(contenu: Contenu): Bloc[] {
  return contenu.pages.flatMap((p) => p.blocs);
}

/** Les articles du stock dont parle la fiche (symptômes) : ce que la page publique a besoin de connaître. */
export function articlesCites(contenu: Contenu): string[] {
  const ids = new Set<string>();
  for (const b of tousLesBlocs(contenu)) {
    if (b.type === 'symptomes') for (const s of b.symptomes) for (const a of s.articles) ids.add(a.article);
  }
  return [...ids];
}

export function imagesCitees(contenu: Contenu): string[] {
  return tousLesBlocs(contenu).flatMap((b) => (b.type === 'image' && b.image ? [b.image] : []));
}

/** Une fiche qui parle de médicaments porte, sur chaque page, l'avertissement qu'elle n'est pas un avis médical. */
export function estMedicale(contenu: Contenu): boolean {
  return tousLesBlocs(contenu).some((b) => b.type === 'scanner' || b.type === 'symptomes');
}

/** Le texte du QR code Wi-Fi, lu par l'appareil photo des téléphones. */
export function texteWifi(reseau: string, motDePasse: string, securite: 'WPA' | 'WEP' | 'nopass'): string {
  const echapper = (s: string) => s.replace(/([\\;,:"])/g, '\\$1');
  return securite === 'nopass'
    ? `WIFI:T:nopass;S:${echapper(reseau)};;`
    : `WIFI:T:${securite};S:${echapper(reseau)};P:${echapper(motDePasse)};;`;
}

/** Ce que contient une fiche neuve : une page d'accueil, et pour la pharmacie, de quoi démarrer. */
export function contenuDeDepart(modele: 'vide' | 'pharmacie', tableau: string | null): Contenu {
  if (modele === 'vide') {
    return { pages: [{ id: 'accueil', titre: 'Accueil', blocs: [{ type: 'texte', id: 'b1', titre: '', texte: '' }] }] };
  }
  return {
    pages: [
      {
        id: 'accueil',
        titre: 'Accueil',
        blocs: [
          { type: 'texte', id: 'b1', titre: '', texte: 'Où est rangée la pharmacie, ce qu’il faut savoir.' },
          { type: 'bouton', id: 'b2', texte: 'Scanner une boîte', sousTexte: 'Ce que c’est, pour quoi, les précautions', page: 'scanner' },
          { type: 'bouton', id: 'b3', texte: 'J’ai un symptôme', sousTexte: 'Ce que la réserve propose', page: 'symptomes' },
          {
            type: 'numeros',
            id: 'b4',
            titre: 'Numéros utiles',
            numeros: [
              { nom: 'SAMU', numero: '15' },
              { nom: 'Urgences', numero: '112' },
            ],
          },
        ],
      },
      { id: 'scanner', titre: 'Scanner une boîte', blocs: [{ type: 'scanner', id: 'b5', tableau }] },
      {
        id: 'symptomes',
        titre: 'J’ai un symptôme',
        blocs: [{ type: 'symptomes', id: 'b6', tableau, symptomes: [] }],
      },
    ],
  };
}
