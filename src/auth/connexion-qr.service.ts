import { Injectable } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import QRCode from 'qrcode';
import { ClockService } from '../common/clock/clock.service';
import { AppException } from '../common/errors/app.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { RedisService } from '../common/redis/redis.service';
import { NetworkService } from '../network/network.service';
import { buildServerLink } from '../network/server-link';
import { AuthService } from './auth.service';

/** Durée de vie d'un QR code de connexion : de quoi sortir son téléphone. */
export const CONNEXION_QR_TTL_SECONDES = 300;

const cle = (jeton: string) =>
  `connexion-qr:${createHash('sha256').update(jeton).digest('hex')}`;

/**
 * Se connecter sur son téléphone en scannant un QR code affiché sur la
 * page « Mon compte ». Le QR code porte l'adresse du serveur, son
 * empreinte et un jeton aléatoire (256 bits), à usage unique et valable
 * cinq minutes. Seule son empreinte est gardée, dans Redis : un jeton lu
 * dans la base ne servirait à rien.
 */
@Injectable()
export class ConnexionQrService {
  constructor(
    private readonly redis: RedisService,
    private readonly network: NetworkService,
    private readonly auth: AuthService,
    private readonly clock: ClockService,
  ) {}

  async creer(userId: string, origine?: string) {
    const jeton = randomBytes(32).toString('base64url');
    await this.redis.client.set(cle(jeton), userId, 'EX', CONNEXION_QR_TTL_SECONDES);
    const { address, local } = this.network.adressesDuTelephone(origine);
    const link = buildServerLink({
      address,
      local,
      fingerprint: this.network.fingerprint,
      login: jeton,
    });
    return {
      address,
      localAddress: local,
      expiresAt: this.clock.in(CONNEXION_QR_TTL_SECONDES),
      link,
      qrSvg: await QRCode.toString(link, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' }),
    };
  }

  /** Échange le jeton contre une session ; il ne sert qu'une fois. */
  async echanger(
    jeton: string,
    device: { deviceId?: string; deviceName?: string; appVersion?: string },
  ) {
    const userId = await this.redis.client.getdel(cle(jeton));
    if (!userId) {
      throw AppException.unauthorized(
        ErrorCode.INVALID_CREDENTIALS,
        'Ce QR code a expiré ou a déjà servi : affichez-en un nouveau sur la page « Mon compte ».',
      );
    }
    return this.auth.openForUser(userId, device);
  }
}
