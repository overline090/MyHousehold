import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

/**
 * La clé d'une fiche : ce qui, dans le QR code, ouvre la page. Elle est
 * dans le fragment de l'adresse (`/f/<slug>#<clé>`), que le navigateur
 * n'envoie jamais au serveur ni dans un en-tête Referer ; la page la
 * transmet elle-même, en en-tête, pour lire la fiche.
 *
 * Elle n'est pas stockée : elle se recalcule à partir de la clé du
 * serveur (MH_ENCRYPTION_KEY), de la fiche et de sa génération. On peut
 * donc réimprimer le QR code ; « Nouveau QR code » change la génération,
 * et les anciens cessent de marcher. 128 bits : rien à deviner.
 */
export function cleDeFiche(secret: string, ficheId: string, generation: number): string {
  return createHmac('sha256', secret).update(`myhousehold:fiche:${ficheId}:${generation}`).digest().subarray(0, 16).toString('base64url');
}

export function cleValide(secret: string, ficheId: string, generation: number, proposee: unknown): boolean {
  if (typeof proposee !== 'string' || proposee.length > 64) return false;
  const attendue = Buffer.from(cleDeFiche(secret, ficheId, generation));
  const recue = Buffer.from(proposee);
  return attendue.length === recue.length && timingSafeEqual(attendue, recue);
}

const ALPHABET = 'abcdefghijkmnpqrstuvwxyz23456789';

/** L'identifiant de l'adresse : court (le QR code reste lisible de loin), sans lettres qui se confondent. */
export function nouveauSlug(longueur = 10): string {
  return [...randomBytes(longueur)].map((o) => ALPHABET[o % ALPHABET.length]).join('');
}
