/* eslint-disable @typescript-eslint/require-await -- de fausses dépendances, asynchrones comme les vraies */
import { hashRefreshToken } from './tokens.service';

describe('hashRefreshToken', () => {
  it('est déterministe', () => {
    expect(hashRefreshToken('abc')).toBe(hashRefreshToken('abc'));
  });

  it('diffère pour deux jetons distincts', () => {
    expect(hashRefreshToken('abc')).not.toBe(hashRefreshToken('abd'));
  });

  it('ne laisse pas deviner le jeton d’origine', () => {
    const token = 'jeton-de-rafraichissement-en-clair';
    const hash = hashRefreshToken(token);
    expect(hash).not.toContain(token);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
  });
});

import { TokensService } from './tokens.service';

interface Ligne {
  id: string;
  userId: string;
  deviceId: string | null;
  tokenHash: string;
  expiresAt: Date;
  revokedAt: Date | null;
  replacedById: string | null;
}

/** Une table de jetons en mémoire : juste ce que TokensService demande. */
function fausseBase() {
  const lignes: Ligne[] = [];
  let n = 0;
  const trouver = (where: { id?: string; tokenHash?: string }) =>
    lignes.find((l) => (where.id ? l.id === where.id : l.tokenHash === where.tokenHash)) ?? null;
  return {
    lignes,
    refreshToken: {
      findUnique: async ({ where }: { where: { id?: string; tokenHash?: string } }) => {
        const l = trouver(where);
        return l ? { ...l } : null;
      },
      create: async ({ data }: { data: Omit<Ligne, 'id' | 'revokedAt' | 'replacedById'> }) => {
        const ligne: Ligne = { ...data, id: `t${++n}`, revokedAt: null, replacedById: null };
        lignes.push(ligne);
        return { id: ligne.id };
      },
      update: async ({ where, data }: { where: { id: string }; data: Partial<Ligne> }) => {
        Object.assign(trouver(where)!, data);
      },
      updateMany: async ({ where, data }: { where: { id?: { in: string[] }; tokenHash?: string; revokedAt: null }; data: Partial<Ligne> }) => {
        for (const l of lignes) {
          const vise = where.id ? where.id.in.includes(l.id) : l.tokenHash === where.tokenHash;
          if (vise && l.revokedAt === null) Object.assign(l, data);
        }
      },
    },
    device: { updateMany: async () => undefined },
  };
}

describe('TokensService.rotate', () => {
  const maintenant = new Date('2026-12-11T10:00:00Z');
  let base: ReturnType<typeof fausseBase>;
  let service: TokensService;

  beforeEach(() => {
    base = fausseBase();
    service = new TokensService(
      base as never,
      { signAsync: async () => 'acces' } as never,
      { getOrThrow: () => 3600 } as never,
      { now: () => maintenant, in: (s: number) => new Date(maintenant.getTime() + s * 1000) },
    );
  });

  it('remplace le jeton présenté', async () => {
    const t0 = await service.issue('u1', 'appareil');
    const t1 = await service.rotate(t0.refreshToken);
    expect(t1.refreshToken).not.toBe(t0.refreshToken);
    await expect(service.rotate(t1.refreshToken)).resolves.toBeDefined();
  });

  it('pardonne une réponse perdue : le successeur n’a jamais servi', async () => {
    const t0 = await service.issue('u1', 'appareil');
    await service.rotate(t0.refreshToken); // la réponse n'arrive jamais
    const repris = await service.rotate(t0.refreshToken);
    await expect(service.rotate(repris.refreshToken)).resolves.toBeDefined();
  });

  it('pardonne deux renouvellements croisés, quel que soit le jeton gardé', async () => {
    const t0 = await service.issue('u1', 'appareil');
    const a = await service.rotate(t0.refreshToken);
    await service.rotate(t0.refreshToken);
    // L'appareil a gardé la première réponse : elle mène encore quelque part.
    await expect(service.rotate(a.refreshToken)).resolves.toBeDefined();
  });

  it('révoque la chaîne d’un jeton rejoué, et seulement elle', async () => {
    const autre = await service.issue('u1', 'telephone');
    const t0 = await service.issue('u1', 'navigateur');
    const t1 = await service.rotate(t0.refreshToken);
    const t2 = await service.rotate(t1.refreshToken);
    await expect(service.rotate(t0.refreshToken)).rejects.toThrow(/sécurité/);
    await expect(service.rotate(t2.refreshToken)).rejects.toThrow();
    // Le téléphone du même compte reste connecté.
    await expect(service.rotate(autre.refreshToken)).resolves.toBeDefined();
  });

  it('refuse un jeton déconnecté ou inconnu', async () => {
    const t0 = await service.issue('u1', null);
    await service.revoke(t0.refreshToken);
    await expect(service.rotate(t0.refreshToken)).rejects.toThrow(/expirée/);
    await expect(service.rotate('inconnu')).rejects.toThrow(/expirée/);
  });
});
