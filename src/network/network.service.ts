import { createServer as serveurHttp, type Server as ServeurHttp } from 'node:http';
import { createServer, type Server } from 'node:https';
import { isIP } from 'node:net';
import { hostname } from 'node:os';
import type { RequestListener } from 'node:http';
import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
  type OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Bonjour, type Service } from 'bonjour-service';
import { PrismaService } from '../common/prisma/prisma.service';
import { privateIPv4Addresses } from './local-addresses';
import { ensureCertificate, type TlsMaterial } from './tls';

/** Le type de service annoncé sur le réseau local : `_myhousehold._tcp`. */
export const MDNS_TYPE = 'myhousehold';

/**
 * Ce qui permet au téléphone de trouver le serveur et de lui faire
 * confiance : l'écoute HTTPS sur le réseau local, le certificat et son
 * empreinte, et l'annonce sur le Wi-Fi.
 */
@Injectable()
export class NetworkService
  implements OnModuleInit, OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly logger = new Logger(NetworkService.name);
  private tls!: TlsMaterial;
  private https?: Server;
  private fiches?: ServeurHttp;
  private bonjour?: Bonjour;
  private annonce?: Service;
  private nomAnnonce?: string;
  private minuterie?: NodeJS.Timeout;

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  onModuleInit(): void {
    const machine = hostname();
    this.tls = ensureCertificate(
      this.config.getOrThrow<string>('MH_DATA_DIR'),
      [machine, `${machine}.local`, 'localhost'],
      ['127.0.0.1', ...privateIPv4Addresses()],
    );
  }

  get fingerprint(): string {
    return this.tls.fingerprint;
  }

  /** L'annonce sur le Wi-Fi (mDNS) est-elle publiée ? */
  get annonceActive(): boolean {
    return this.annonce !== undefined && this.annonce !== null;
  }

  get httpsPort(): number {
    return this.config.getOrThrow<number>('MH_HTTPS_PORT');
  }

  /**
   * L'adresse à donner au téléphone sur le réseau de la maison. Faute
   * d'adresse privée connue (un conteneur isolé du réseau), le nom
   * mDNS de la machine.
   */
  localAddress(): string {
    const ip = privateIPv4Addresses()[0] ?? `${hostname()}.local`;
    return `https://${ip}:${this.httpsPort}`;
  }

  /**
   * Les adresses à mettre dans le QR code du serveur. Un vrai nom de
   * domaine en HTTPS (sous-domaine compris) passe d'abord : il marche
   * partout, chez soi comme dehors. On le prend dans l'adresse par
   * laquelle l'administrateur ouvre la page — elle a fait ses preuves —,
   * sinon dans `MH_PUBLIC_URL`. L'adresse du réseau de la maison suit,
   * en secours, si le nom ne répond pas depuis le Wi-Fi.
   */
  adressesDuTelephone(origineDeLaRequete?: string): { address: string; local: string | null } {
    const locale = this.localAddress();
    const publique = [origineDeLaRequete, this.config.get<string>('MH_PUBLIC_URL')]
      .find((a): a is string => !!a && adressePubliqueUtilisable(a));
    return publique ? { address: new URL(publique).origin, local: locale } : { address: locale, local: null };
  }

  /** Démarre l'écoute HTTPS, sur toutes les interfaces : c'est elle que le téléphone joint. */
  listenHttps(handler: RequestListener): void {
    this.https = createServer({ key: this.tls.key, cert: this.tls.cert }, handler);
    this.https.listen(this.httpsPort);
  }

  get fichesPort(): number {
    return this.config.get<number>('MH_FICHES_PORT') ?? 0;
  }

  /**
   * Le début de l'adresse des QR codes des fiches. Un serveur publié
   * sous un vrai nom de domaine en HTTPS : cette adresse-là, qui marche
   * partout. Sinon le réseau de la maison, en HTTP sur le port des
   * fiches, pour que le visiteur n'ait aucun certificat à accepter.
   */
  baseDesFiches(): { url: string; local: boolean } {
    const publique = this.config.get<string>('MH_PUBLIC_URL');
    if (publique && adressePubliqueUtilisable(publique)) {
      return { url: publique.replace(/\/+$/, ''), local: false };
    }
    if (this.fichesPort > 0) {
      const ip = privateIPv4Addresses()[0] ?? `${hostname()}.local`;
      return { url: `http://${ip}:${this.fichesPort}`, local: true };
    }
    return { url: this.localAddress(), local: true };
  }

  /**
   * L'écoute HTTP des fiches, sur toutes les interfaces. Elle ne laisse
   * passer que la page d'une fiche, ses fichiers et sa lecture : ni la
   * connexion, ni l'API, ni l'interface du foyer ne circulent en clair.
   */
  listenFiches(handler: RequestListener): void {
    if (this.fichesPort <= 0) return;
    this.fiches = serveurHttp((req, res) => {
      if (cheminDeFiche(req.url ?? '')) {
        handler(req, res);
        return;
      }
      res.statusCode = 404;
      res.setHeader('content-type', 'text/plain; charset=utf-8');
      res.end('Introuvable.');
    });
    this.fiches.on('error', (e) => this.logger.warn(`Port des fiches (${this.fichesPort}) indisponible : ${String(e)}`));
    this.fiches.listen(this.fichesPort);
  }

  async onApplicationBootstrap(): Promise<void> {
    if (!this.config.get<boolean>('MH_MDNS')) {
      return;
    }

    try {
      this.bonjour = new Bonjour();
      await this.annoncer();
      // Le nom du foyer peut changer, ou n'exister qu'après l'assistant.
      this.minuterie = setInterval(() => void this.annoncer(), 60_000);
      this.minuterie.unref();
    } catch (error) {
      // Sans multicast (réseau Docker isolé), le serveur reste joignable
      // par QR code ou par adresse : l'annonce est un confort.
      this.logger.warn(`Annonce sur le réseau local impossible : ${String(error)}`);
    }
  }

  private async annoncer(): Promise<void> {
    const foyer = await this.prisma.household.findFirst({
      where: { deletedAt: null },
      select: { name: true },
    });
    const nom = foyer?.name ?? 'MyHousehold';
    if (nom === this.nomAnnonce) {
      return;
    }

    // Le nom change : on retire l'ancienne annonce avant de publier la
    // nouvelle, sinon le téléphone verrait deux serveurs.
    const arreter = this.annonce?.stop as ((fin: () => void) => void) | undefined;
    if (arreter) {
      await new Promise<void>((fin) => arreter.call(this.annonce, fin));
    }
    this.annonce = this.bonjour!.publish({
      name: nom,
      type: MDNS_TYPE,
      port: this.httpsPort,
      txt: { v: '1' },
    });
    this.nomAnnonce = nom;
  }

  async onApplicationShutdown(): Promise<void> {
    clearInterval(this.minuterie);
    await new Promise<void>((fin) =>
      this.bonjour ? this.bonjour.unpublishAll(() => fin()) : fin(),
    );
    this.bonjour?.destroy();
    await new Promise<void>((fin) =>
      this.https ? this.https.close(() => fin()) : fin(),
    );
    await new Promise<void>((fin) =>
      this.fiches ? this.fiches.close(() => fin()) : fin(),
    );
  }
}

/** Ce que le port des fiches laisse passer : la page, ses fichiers construits, sa lecture. */
export function cheminDeFiche(url: string): boolean {
  const chemin = url.split('?')[0];
  if (chemin.includes('..') || chemin.includes('%2e') || chemin.includes('%2E')) return false;
  return /^\/f\/[a-z0-9]{6,20}\/?$/.test(chemin) || /^\/assets\/[\w.-]+$/.test(chemin) || /^\/api\/v1\/public\/fiches\/[a-z0-9]{6,20}(\/scan)?$/.test(chemin);
}

/**
 * D'où vient une requête, telle que le navigateur l'a tapée : derrière un
 * reverse proxy, ce sont ses en-têtes qui le disent.
 */
export function origineDeLaRequete(requete: {
  secure?: boolean;
  headers: Record<string, string | string[] | undefined>;
}): string | undefined {
  const premier = (v: string | string[] | undefined) =>
    (Array.isArray(v) ? v[0] : v)?.split(',')[0]?.trim() || undefined;
  const hote = premier(requete.headers['x-forwarded-host']) ?? premier(requete.headers.host);
  if (!hote) return undefined;
  const protocole = premier(requete.headers['x-forwarded-proto']) ?? (requete.secure ? 'https' : 'http');
  return `${protocole}://${hote}`;
}

/**
 * Une adresse publique en HTTPS sous un vrai nom : pas une IP, pas un nom
 * du réseau local, pas l'exemple de la documentation (`example.com`).
 */
export function adressePubliqueUtilisable(adresse: string): boolean {
  let url: URL;
  try {
    url = new URL(adresse);
  } catch {
    return false;
  }
  const hote = url.hostname.replace(/^\[|\]$/g, '');
  return url.protocol === 'https:' && isIP(hote) === 0 && hote.includes('.') && !/\.(local|lan|home|internal)$/i.test(hote) && hote !== 'localhost' && !/(^|\.)example\.(com|org|net)$/i.test(hote);
}
