/**
 * Ce qu'encode le QR code du serveur, lu par l'app :
 *
 *   myhousehold://serveur?adresse=https://192.168.1.20:3443&empreinte=<sha-256>&code=K7MP-4RQX
 *
 * L'empreinte y est entière : avec le QR code, l'app vérifie le
 * serveur sans rien demander. Le code d'appariement est facultatif —
 * absent, le lien sert seulement à trouver le serveur.
 *
 * `adresse` est le nom de domaine du serveur quand il en a un ; `locale`
 * porte alors l'adresse du réseau de la maison, que l'app essaie si le
 * nom ne répond pas. Derrière un reverse proxy au vrai certificat,
 * l'empreinte est celle du certificat du serveur, pas celle du proxy :
 * l'app se fie alors à l'autorité de certification pour le nom.
 *
 * `connexion` est un jeton à usage unique, de quelques minutes, montré
 * sur la page « Mon compte » : l'app s'en sert pour ouvrir la session
 * sans mot de passe.
 */
export function buildServerLink(params: {
  address: string;
  fingerprint: string;
  code?: string;
  local?: string | null;
  login?: string;
}): string {
  const query = new URLSearchParams({
    adresse: params.address,
    empreinte: params.fingerprint,
  });
  if (params.local && params.local !== params.address) {
    query.set('locale', params.local);
  }
  if (params.code) {
    query.set('code', params.code);
  }
  if (params.login) {
    query.set('connexion', params.login);
  }
  return `myhousehold://serveur?${query.toString()}`;
}
