import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseBoolPipe,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  Res,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Right } from '@prisma/client';
import type { Response } from 'express';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Public } from '../auth/decorators/public.decorator';
import { AuthenticatedUser } from '../auth/jwt.strategy';
import { RequireRight } from '../households/decorators/require-right.decorator';
import { CalendarsService } from './calendars.service';
import {
  ClientGoogleDto,
  DemarrerGoogleDto,
  LierCalDavDto,
  MotDePasseCalDavDto,
  ReglagesAgendaDto,
  ReponseSuppressionsDto,
  TerminerGoogleDto,
} from './dto';

/**
 * Mes agendas : chacun ne voit et ne règle que les siens. L'agenda d'un
 * autre membre répond 404, comme s'il n'existait pas.
 */
@ApiTags('calendars')
@Controller('users/me/calendars')
@RequireRight(Right.VIEW)
export class CalendarsController {
  constructor(private readonly calendars: CalendarsService) {}

  @Get()
  @ApiOperation({ summary: 'Mes agendas liés' })
  liste(@CurrentUser() user: AuthenticatedUser) {
    return this.calendars.liste(user.id);
  }

  @Get('google')
  @ApiOperation({ summary: 'Google est-il configuré, et comment revient-on de chez Google' })
  google() {
    return this.calendars.etatGoogle().then(({ configured, mode }) => ({ configured, mode }));
  }

  @Post('google/start')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Commencer la liaison avec Google : l’adresse où se connecter' })
  demarrerGoogle(@CurrentUser() user: AuthenticatedUser, @Body() dto: DemarrerGoogleDto) {
    return this.calendars.demarrerGoogle(user.id, dto.accountId);
  }

  @Post('google/finish')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Finir la liaison avec Google, avec l’adresse où Google a fini' })
  terminerGoogle(@CurrentUser() user: AuthenticatedUser, @Body() dto: TerminerGoogleDto) {
    return this.calendars.terminerGoogleCollee(user.id, dto.url);
  }

  @Post('caldav')
  @ApiOperation({ summary: 'Lier un compte CalDAV' })
  lierCalDav(@CurrentUser() user: AuthenticatedUser, @Body() dto: LierCalDavDto) {
    return this.calendars.lierCalDav(user.id, dto);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Un agenda lié, ses réglages et ses derniers échanges' })
  un(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.calendars.un(user.id, id);
  }

  @Put(':id/password')
  @ApiOperation({ summary: 'Saisir de nouveau le mot de passe CalDAV' })
  motDePasse(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: MotDePasseCalDavDto,
  ) {
    return this.calendars.motDePasseCalDav(user.id, id, dto.password);
  }

  @Post(':id/trial')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Essai à blanc : ce que fera la synchronisation, sans rien écrire' })
  essai(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReglagesAgendaDto,
  ) {
    return this.calendars.essai(user.id, id, dto);
  }

  @Put(':id/settings')
  @ApiOperation({ summary: 'Enregistrer les réglages, activer et synchroniser' })
  reglages(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReglagesAgendaDto,
  ) {
    return this.calendars.reglages(user.id, id, dto);
  }

  @Post(':id/sync')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Synchroniser maintenant' })
  synchroniser(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.calendars.synchroniserMaintenant(user.id, id);
  }

  @Post(':id/deletions')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Répondre aux suppressions faites d’un coup chez le fournisseur' })
  suppressions(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReponseSuppressionsDto,
  ) {
    return this.calendars.repondreSuppressions(user.id, id, dto.answer);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Retirer un agenda ; removeRemote=true supprime aussi l’agenda du foyer chez le fournisseur' })
  retirer(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Query('removeRemote', new ParseBoolPipe({ optional: true })) supprimer?: boolean,
  ): Promise<void> {
    return this.calendars.retirer(user.id, id, supprimer ?? false);
  }
}

/** Le retour de Google, pour un serveur qui a une adresse publique. */
@ApiTags('calendars')
@Controller('calendars/google')
export class GoogleCallbackController {
  constructor(private readonly calendars: CalendarsService) {}

  @Public()
  @Get('callback')
  @ApiOperation({ summary: 'Retour de Google après la connexion' })
  async retour(
    @Query('state') etat: string | undefined,
    @Query('code') code: string | undefined,
    @Query('error') erreur: string | undefined,
    @Res() res: Response,
  ): Promise<void> {
    if (erreur || !etat || !code) {
      res.redirect(303, `/agendas?erreur=${encodeURIComponent('Google n’a pas donné l’accès : recommencez, et acceptez les deux autorisations.')}`);
      return;
    }
    try {
      const id = await this.calendars.terminerGoogle(etat, code, null);
      res.redirect(303, `/agendas/${id}`);
    } catch (e) {
      const message = e instanceof Error ? e.message : 'La liaison avec Google a échoué.';
      res.redirect(303, `/agendas?erreur=${encodeURIComponent(message)}`);
    }
  }
}

/** Administration › Agendas : les identifiants Google du serveur. */
@ApiTags('admin')
@Controller('admin/calendars/google')
@RequireRight(Right.MANAGE_SERVER)
export class CalendarsAdminController {
  constructor(private readonly calendars: CalendarsService) {}

  @Get()
  @ApiOperation({ summary: 'Google est-il configuré, et par où' })
  etat() {
    return this.calendars.etatGoogle();
  }

  @Put()
  @ApiOperation({ summary: 'Enregistrer l’ID client et le code secret Google (chiffrés)' })
  enregistrer(@Body() dto: ClientGoogleDto) {
    return this.calendars.enregistrerClientGoogle(dto);
  }

  @Delete()
  @ApiOperation({ summary: 'Oublier les identifiants Google enregistrés ici' })
  effacer() {
    return this.calendars.effacerClientGoogle();
  }
}
