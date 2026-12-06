import { ConfigService } from '@nestjs/config';
import { FixedClock } from '../common/clock/clock.service';
import type { PrismaService } from '../common/prisma/prisma.service';
import { INTERVALLE_MINIMAL_TELEPHONE_MS, ReleasesService } from './releases.service';

/** Une base réduite à la ligne d'état des vérifications. */
function fausseBase() {
  let ligne: Record<string, unknown> = { id: 1, checkedAt: null, serverVersion: null, lastError: null };
  return {
    releaseCheck: {
      upsert: () => Promise.resolve(ligne),
      update: ({ data }: { data: Record<string, unknown> }) => Promise.resolve((ligne = { ...ligne, ...data })),
    },
  };
}

describe('vérifier les publications à la demande', () => {
  const fetchOriginal = global.fetch;
  let appels: number;
  let clock: FixedClock;
  let service: ReleasesService;

  beforeEach(() => {
    appels = 0;
    global.fetch = async () => {
      appels++;
      await new Promise((r) => setTimeout(r, 5));
      return new Response(JSON.stringify({ tag_name: 'v99.0.0', assets: [] }), { status: 200 });
    };
    clock = new FixedClock(new Date('2026-12-06T10:00:00Z'));
    const config = new ConfigService({ MH_RELEASES_URL: 'https://serveur', MH_APP_RELEASES_URL: 'https://app' });
    service = new ReleasesService(fausseBase() as unknown as PrismaService, config, clock);
  });

  afterEach(() => {
    global.fetch = fetchOriginal;
  });

  it('deux demandes simultanées ne font qu’une vérification', async () => {
    const [a, b] = await Promise.all([service.checkNow(), service.checkNow()]);
    expect(a).toEqual(b);
    expect(a.checked).toBe(true);
    expect(appels).toBe(2); // la publication du serveur et celle de l'app, une seule fois
  });

  it('un téléphone ne fait revérifier qu’une fois par minute', async () => {
    await service.checkNow(INTERVALLE_MINIMAL_TELEPHONE_MS);
    expect(appels).toBe(2);

    clock.advance(30);
    const refusee = await service.checkNow(INTERVALLE_MINIMAL_TELEPHONE_MS);
    expect(refusee.checked).toBe(false);
    expect(refusee.updateAvailable).toBe(true);
    expect(appels).toBe(2);

    clock.advance(31);
    expect((await service.checkNow(INTERVALLE_MINIMAL_TELEPHONE_MS)).checked).toBe(true);
    expect(appels).toBe(4);
  });

  it('la page d’administration revérifie sans attendre', async () => {
    await service.checkNow();
    clock.advance(5);
    await service.checkNow();
    expect(appels).toBe(4);
  });
});
