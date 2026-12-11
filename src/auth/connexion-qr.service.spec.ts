/* eslint-disable @typescript-eslint/require-await -- de fausses dépendances, asynchrones comme les vraies */
import { ConnexionQrService } from './connexion-qr.service';

describe('ConnexionQrService', () => {
  const memoire = new Map<string, string>();
  const redis = {
    client: {
      set: async (k: string, v: string) => void memoire.set(k, v),
      getdel: async (k: string) => {
        const v = memoire.get(k) ?? null;
        memoire.delete(k);
        return v;
      },
    },
  };
  const network = {
    fingerprint: 'f'.repeat(64),
    adressesDuTelephone: () => ({ address: 'https://maison.dupont.fr', local: 'https://192.168.1.20:3443' }),
  };
  const ouvertes: string[] = [];
  const auth = { openForUser: async (id: string) => (ouvertes.push(id), { user: { id } }) };
  const clock = { in: () => new Date('2026-12-11T10:05:00Z') };
  const service = new ConnexionQrService(redis as never, network as never, auth as never, clock as never);

  it('donne un lien qui porte le domaine, l’adresse locale et un jeton à usage unique', async () => {
    const qr = await service.creer('u1');
    const lien = new URL(qr.link);
    expect(lien.searchParams.get('adresse')).toBe('https://maison.dupont.fr');
    expect(lien.searchParams.get('locale')).toBe('https://192.168.1.20:3443');
    const jeton = lien.searchParams.get('connexion')!;
    expect(jeton).toMatch(/^[A-Za-z0-9_-]{43}$/);
    // Seule l'empreinte du jeton est gardée.
    expect([...memoire.keys()].some((k) => k.includes(jeton))).toBe(false);
    expect(qr.qrSvg).toContain('<svg');

    await service.echanger(jeton, {});
    expect(ouvertes).toEqual(['u1']);
    await expect(service.echanger(jeton, {})).rejects.toThrow(/déjà servi/);
  });
});
