import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

/**
 * Les identifiants d'agenda (jeton Google, mot de passe CalDAV) et le code
 * secret Google du serveur, chiffrés en AES-256-GCM. La clé dérive de
 * MH_ENCRYPTION_KEY, qui ne vit pas en base : une copie de la base seule
 * ne donne accès à aucun agenda.
 *
 * Format : version (1 octet) · nonce (12) · étiquette (16) · texte chiffré.
 */
const VERSION = 1;

function cle(secret: string): Buffer {
  return createHash('sha256').update(`myhousehold:agendas:${secret}`).digest();
}

export function chiffrer(secret: string, valeur: unknown): Buffer {
  const nonce = randomBytes(12);
  const chiffreur = createCipheriv('aes-256-gcm', cle(secret), nonce);
  const texte = Buffer.concat([chiffreur.update(JSON.stringify(valeur), 'utf8'), chiffreur.final()]);
  return Buffer.concat([Buffer.from([VERSION]), nonce, chiffreur.getAuthTag(), texte]);
}

export function dechiffrer<T>(secret: string, donnees: Uint8Array): T {
  const b = Buffer.from(donnees);
  if (b[0] !== VERSION || b.length < 29) throw new Error('Identifiants illisibles.');
  const dechiffreur = createDecipheriv('aes-256-gcm', cle(secret), b.subarray(1, 13));
  dechiffreur.setAuthTag(b.subarray(13, 29));
  const texte = Buffer.concat([dechiffreur.update(b.subarray(29)), dechiffreur.final()]).toString('utf8');
  return JSON.parse(texte) as T;
}
