import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomBytes } from 'node:crypto';
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import sharp from 'sharp';
import { AppException } from '../common/errors/app.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { NOM_IMAGE } from './contenu';

/**
 * Les images des fiches : une photo de l'armoire, du tableau électrique.
 * Ramenées à 1200 pixels de large en WebP, rangées par fiche à côté de
 * la base (MH_DATA_DIR/fiches/<id>/).
 */
@Injectable()
export class FichesImagesService {
  private readonly logger = new Logger(FichesImagesService.name);
  private readonly racine: string;

  constructor(config: ConfigService) {
    this.racine = resolve(config.getOrThrow<string>('MH_DATA_DIR'), 'fiches');
  }

  private dossier(ficheId: string): string {
    return join(this.racine, ficheId);
  }

  async store(ficheId: string, donnees: Buffer): Promise<string> {
    let image: Buffer;
    try {
      image = await sharp(donnees).rotate().resize({ width: 1200, height: 1600, fit: 'inside', withoutEnlargement: true }).webp({ quality: 78 }).toBuffer();
    } catch {
      throw AppException.badRequest(
        ErrorCode.VALIDATION_FAILED,
        "Ce fichier n'est pas une image que le serveur sache lire (JPEG, PNG, WebP, HEIC).",
      );
    }
    await mkdir(this.dossier(ficheId), { recursive: true });
    const nom = `${randomBytes(9).toString('hex')}.webp`;
    await writeFile(join(this.dossier(ficheId), nom), image);
    return nom;
  }

  async read(ficheId: string, nom: string): Promise<Buffer | null> {
    if (!NOM_IMAGE.test(nom)) return null;
    return readFile(join(this.dossier(ficheId), nom)).catch(() => null);
  }

  /** Les images, en adresses data: : la page des visiteurs les reçoit avec la fiche, sans autre requête. */
  async dataUrls(ficheId: string, noms: string[]): Promise<Record<string, string>> {
    const resultat: Record<string, string> = {};
    for (const nom of new Set(noms)) {
      const donnees = await this.read(ficheId, nom);
      if (donnees) resultat[nom] = `data:image/webp;base64,${donnees.toString('base64')}`;
    }
    return resultat;
  }

  /** Efface les images que ni le brouillon ni la version publiée n'utilisent plus. */
  async garderSeulement(ficheId: string, utiles: string[]): Promise<void> {
    const garder = new Set(utiles);
    const presentes = await readdir(this.dossier(ficheId)).catch(() => [] as string[]);
    for (const nom of presentes) {
      if (!garder.has(nom)) await rm(join(this.dossier(ficheId), nom), { force: true }).catch(() => {});
    }
  }

  async removeAll(ficheId: string): Promise<void> {
    await rm(this.dossier(ficheId), { recursive: true, force: true }).catch((e: unknown) => this.logger.warn(`Images non effacées : ${String(e)}`));
  }
}
