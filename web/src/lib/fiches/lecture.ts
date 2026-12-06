/**
 * Lire un code-barres sur une photo. La page d'une fiche est souvent
 * servie en HTTP simple sur le réseau de la maison : le navigateur n'y
 * donne pas la caméra en direct, mais il ouvre l'appareil photo pour
 * prendre une photo. On cherche le code dans la photo : avec le
 * lecteur du navigateur quand il en a un, sinon avec ZXing, chargé à la
 * demande (il ne pèse rien tant qu'on ne scanne pas).
 */

import type { DecodeHintType } from '@zxing/library';

const COTE_MAX = 1600;

interface DetecteurNatif {
  detect(source: ImageBitmap): Promise<{ rawValue: string }[]>;
}

async function imageDe(fichier: Blob): Promise<ImageBitmap> {
  return createImageBitmap(fichier, { imageOrientation: 'from-image' });
}

async function parLeNavigateur(image: ImageBitmap): Promise<string | null> {
  const Classe = (window as unknown as { BarcodeDetector?: new (o?: { formats: string[] }) => DetecteurNatif }).BarcodeDetector;
  if (!Classe) return null;
  try {
    const detecteur = new Classe({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'qr_code', 'data_matrix'] });
    const trouves = await detecteur.detect(image);
    return trouves[0]?.rawValue ?? null;
  } catch {
    return null;
  }
}

/** Les niveaux de gris de l'image, réduite à une taille que ZXing lit vite. */
function niveauxDeGris(image: ImageBitmap): { gris: Uint8ClampedArray; largeur: number; hauteur: number } {
  const echelle = Math.min(1, COTE_MAX / Math.max(image.width, image.height));
  const largeur = Math.max(1, Math.round(image.width * echelle));
  const hauteur = Math.max(1, Math.round(image.height * echelle));
  const toile = document.createElement('canvas');
  toile.width = largeur;
  toile.height = hauteur;
  const ctx = toile.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(image, 0, 0, largeur, hauteur);
  const rgba = ctx.getImageData(0, 0, largeur, hauteur).data;
  const gris = new Uint8ClampedArray(largeur * hauteur);
  for (let i = 0, j = 0; i < gris.length; i++, j += 4) gris[i] = (rgba[j] * 2 + rgba[j + 1] * 5 + rgba[j + 2]) >> 3;
  return { gris, largeur, hauteur };
}

function tourner(gris: Uint8ClampedArray, largeur: number, hauteur: number): Uint8ClampedArray {
  const sortie = new Uint8ClampedArray(gris.length);
  for (let y = 0; y < hauteur; y++) for (let x = 0; x < largeur; x++) sortie[x * hauteur + (hauteur - 1 - y)] = gris[y * largeur + x];
  return sortie;
}

async function parZxing(image: ImageBitmap): Promise<string | null> {
  const z = await import('@zxing/library');
  const lecteur = new z.MultiFormatReader();
  const indices = new Map<DecodeHintType, unknown>([
    [
      z.DecodeHintType.POSSIBLE_FORMATS,
      [z.BarcodeFormat.EAN_13, z.BarcodeFormat.EAN_8, z.BarcodeFormat.UPC_A, z.BarcodeFormat.UPC_E, z.BarcodeFormat.CODE_128, z.BarcodeFormat.CODE_39, z.BarcodeFormat.QR_CODE, z.BarcodeFormat.DATA_MATRIX],
    ],
    [z.DecodeHintType.TRY_HARDER, true],
  ]);
  lecteur.setHints(indices);
  const { gris, largeur, hauteur } = niveauxDeGris(image);
  // La boîte photographiée en long ou en large.
  for (const [donnees, l, h] of [
    [gris, largeur, hauteur],
    [tourner(gris, largeur, hauteur), hauteur, largeur],
  ] as const) {
    try {
      const source = new z.RGBLuminanceSource(donnees, l, h);
      const resultat = lecteur.decode(new z.BinaryBitmap(new z.HybridBinarizer(source)), indices);
      return resultat.getText();
    } catch {
      // Rien dans ce sens : on essaie l'autre.
    }
  }
  return null;
}

export async function lireCodeSurPhoto(fichier: Blob): Promise<string | null> {
  const image = await imageDe(fichier);
  try {
    return (await parLeNavigateur(image)) ?? (await parZxing(image));
  } finally {
    image.close();
  }
}
