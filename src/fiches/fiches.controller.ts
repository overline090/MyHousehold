import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Right } from '@prisma/client';
import { Response } from 'express';
import { Public } from '../auth/decorators/public.decorator';
import { AppException } from '../common/errors/app.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { RequireRight } from '../households/decorators/require-right.decorator';
import { ApercuDto, CreateFicheDto, ScanApercuQuery, ScanPublicQuery, UpdateFicheDto } from './dto/fiches.dto';
import { FichesService } from './fiches.service';

const TAILLE_MAX = 12 * 1024 * 1024;

/**
 * Le plugin Fiches, côté foyer : composer les fiches, les prévisualiser,
 * les publier, imprimer leur QR code. Réservé à qui gère les tâches,
 * comme les tableaux du stock.
 */
@ApiTags('fiches')
@Controller('fiches')
export class FichesController {
  constructor(private readonly fiches: FichesService) {}

  @Get()
  @RequireRight(Right.MANAGE_TASKS)
  @ApiOperation({ summary: 'Les fiches' })
  async list() {
    await this.fiches.actif();
    return this.fiches.list();
  }

  @Post()
  @RequireRight(Right.MANAGE_TASKS)
  async create(@Body() dto: CreateFicheDto) {
    await this.fiches.actif();
    return this.fiches.create(dto);
  }

  @Post('apercu')
  @RequireRight(Right.MANAGE_TASKS)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Ce qu’il faut pour dessiner un contenu : articles du stock, QR codes Wi-Fi' })
  async apercu(@Body() dto: ApercuDto) {
    await this.fiches.actif();
    return this.fiches.apercu(dto.contenu);
  }

  @Get('scan')
  @RequireRight(Right.MANAGE_TASKS)
  @ApiOperation({ summary: 'Un code scanné dans l’aperçu : l’article du tableau' })
  async scan(@Query() q: ScanApercuQuery) {
    await this.fiches.actif();
    return this.fiches.scanApercu(q.tableau, q.code);
  }

  @Get(':id')
  @RequireRight(Right.MANAGE_TASKS)
  async get(@Param('id', ParseUUIDPipe) id: string) {
    await this.fiches.actif();
    return this.fiches.get(id);
  }

  @Patch(':id')
  @RequireRight(Right.MANAGE_TASKS)
  async update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateFicheDto) {
    await this.fiches.actif();
    return this.fiches.update(id, dto);
  }

  @Delete(':id')
  @RequireRight(Right.MANAGE_TASKS)
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    await this.fiches.actif();
    await this.fiches.remove(id);
  }

  @Post(':id/publier')
  @RequireRight(Right.MANAGE_TASKS)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Le brouillon devient ce que voient les visiteurs' })
  async publish(@Param('id', ParseUUIDPipe) id: string) {
    await this.fiches.actif();
    return this.fiches.publish(id);
  }

  @Get(':id/qr')
  @RequireRight(Right.MANAGE_TASKS)
  @ApiOperation({ summary: 'Le lien du QR code et son dessin (SVG)' })
  async qr(@Param('id', ParseUUIDPipe) id: string) {
    await this.fiches.actif();
    return this.fiches.qr(id);
  }

  @Post(':id/qr')
  @RequireRight(Right.MANAGE_TASKS)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Nouveau QR code : ceux déjà imprimés cessent de marcher' })
  async nouvelleCle(@Param('id', ParseUUIDPipe) id: string) {
    await this.fiches.actif();
    return this.fiches.nouvelleCle(id);
  }

  @Post(':id/images')
  @RequireRight(Right.MANAGE_TASKS)
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: TAILLE_MAX } }))
  @ApiConsumes('multipart/form-data')
  async ajouterImage(@Param('id', ParseUUIDPipe) id: string, @UploadedFile() file?: { buffer: Buffer }) {
    await this.fiches.actif();
    if (!file?.buffer?.length) throw AppException.badRequest(ErrorCode.VALIDATION_FAILED, 'Aucune image reçue.');
    return this.fiches.ajouterImage(id, file.buffer);
  }

  @Get(':id/images/:nom')
  @RequireRight(Right.MANAGE_TASKS)
  async image(@Param('id', ParseUUIDPipe) id: string, @Param('nom') nom: string, @Res() res: Response): Promise<void> {
    await this.fiches.actif();
    const donnees = await this.fiches.image(id, nom);
    res.setHeader('content-type', 'image/webp');
    res.setHeader('cache-control', 'private, max-age=86400');
    res.send(donnees);
  }
}

/**
 * La lecture d'une fiche par un visiteur, sans compte : la clé du QR
 * code arrive en en-tête (`X-Cle-Fiche`). Rien ne se met en cache, rien
 * ne s'indexe.
 */
@ApiTags('fiches')
@Controller('public/fiches')
export class FichesPubliquesController {
  constructor(private readonly fiches: FichesService) {}

  private entetes(res: Response) {
    res.setHeader('cache-control', 'no-store');
    res.setHeader('x-robots-tag', 'noindex, nofollow');
  }

  @Public()
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @Get(':slug')
  @ApiOperation({ summary: 'Une fiche publiée, pour qui a la clé de son QR code' })
  async lire(@Param('slug') slug: string, @Headers('x-cle-fiche') cle: string | undefined, @Res({ passthrough: true }) res: Response) {
    this.entetes(res);
    return this.fiches.lire(slug, cle);
  }

  @Public()
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @Get(':slug/scan')
  @ApiOperation({ summary: 'Un code-barres scanné sur la fiche : l’article du tableau de ce bloc' })
  async scan(
    @Param('slug') slug: string,
    @Headers('x-cle-fiche') cle: string | undefined,
    @Query() q: ScanPublicQuery,
    @Res({ passthrough: true }) res: Response,
  ) {
    this.entetes(res);
    return this.fiches.scanPublic(slug, cle, q.bloc, q.code);
  }
}
