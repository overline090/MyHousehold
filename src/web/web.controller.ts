import { Controller, Get, Inject, Res } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { Response } from 'express';
import { join } from 'node:path';
import { Public } from '../auth/decorators/public.decorator';

/** Racine des fichiers construits de l'interface web. */
export const RACINE_WEB = 'RACINE_WEB';

/**
 * La page de l'assistant d'installation.
 *
 * Elle partage son chemin avec les routes de l'API — `/setup` est la
 * page, `/setup/...` sont les routes — et le routeur répondrait donc
 * 404 sur la page sans ce point d'entrée explicite.
 */
@ApiExcludeController()
@Controller()
export class WebController {
  constructor(@Inject(RACINE_WEB) private readonly racine: string) {}

  @Public()
  @Get('setup')
  assistant(@Res() res: Response): void {
    res.sendFile(join(this.racine, 'index.html'));
  }

  /**
   * La page d'une fiche, ouverte par son QR code. Elle est aussi servie
   * en HTTP simple sur le réseau de la maison : sa politique de sécurité
   * ne demande donc pas de passer en HTTPS, et rien d'autre n'y est
   * permis que ses propres fichiers. Elle ne contient rien : elle lit la
   * fiche avec la clé du QR code, qu'elle seule connaît.
   */
  @Public()
  @Get('f/:slug')
  fiche(@Res() res: Response): void {
    res.setHeader(
      'content-security-policy',
      [
        "default-src 'self'",
        "script-src 'self'",
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data: blob:",
        "connect-src 'self'",
        "font-src 'self'",
        "object-src 'none'",
        "base-uri 'none'",
        "form-action 'none'",
        "frame-ancestors 'none'",
      ].join('; '),
    );
    res.setHeader('referrer-policy', 'no-referrer');
    res.setHeader('x-robots-tag', 'noindex, nofollow');
    res.setHeader('cache-control', 'no-store');
    res.sendFile(join(this.racine, 'fiche.html'));
  }
}
