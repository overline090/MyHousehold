import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Right } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { AuthenticatedUser } from '../auth/jwt.strategy';
import { RequireRight } from '../households/decorators/require-right.decorator';
import { PluginsService } from '../plugins/plugins.service';
import {
  CreateDrinkDto,
  CreateHeightDto,
  CreateReminderDto,
  CreateWeighingDto,
  PeriodQuery,
  UpdateChildDto,
  UpdateDrinkDto,
  UpdateHeightDto,
  UpdateProfileDto,
  UpdateReminderDto,
  UpdateWeighingDto,
} from './dto/sante.dto';
import { SanteService } from './sante.service';

/**
 * Le plugin Santé. Chacun ne touche qu'à ses propres données ; voir
 * celles d'un autre n'est possible que s'il les partage, ou pour un
 * enfant que l'on suit. Toutes les routes répondent 403 tant que le
 * plugin n'est pas activé.
 */
@ApiTags('sante')
@Controller('sante')
@RequireRight(Right.VIEW)
export class SanteController {
  constructor(
    private readonly sante: SanteService,
    private readonly plugins: PluginsService,
  ) {}

  private actif() {
    return this.plugins.assertEnabled('sante');
  }

  @Get('profile')
  @ApiOperation({ summary: 'Mes réglages santé (objectif, journée, taille, partages)' })
  async profile(@CurrentUser() user: AuthenticatedUser) {
    await this.actif();
    return this.sante.profile(user);
  }

  @Patch('profile')
  @ApiOperation({ summary: 'Modifier mes réglages santé' })
  async updateProfile(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateProfileDto,
  ) {
    await this.actif();
    return this.sante.updateProfile(user, dto);
  }

  @Get('drinks')
  @ApiOperation({ summary: 'Ce que j’ai bu (huit derniers jours par défaut)' })
  async drinks(@CurrentUser() user: AuthenticatedUser, @Query() q: PeriodQuery) {
    await this.actif();
    return this.sante.drinks(user.id, q);
  }

  @Post('drinks')
  @ApiOperation({ summary: 'Ajouter ce que j’ai bu' })
  async createDrink(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateDrinkDto) {
    await this.actif();
    return this.sante.createDrink(user.id, dto);
  }

  @Patch('drinks/:id')
  async updateDrink(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateDrinkDto,
  ) {
    await this.actif();
    return this.sante.updateDrink(user.id, id, dto);
  }

  @Delete('drinks/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteDrink(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.actif();
    await this.sante.deleteDrink(user.id, id);
  }

  @Get('weighings')
  @ApiOperation({ summary: 'Mes pesées (un peu plus d’un an par défaut)' })
  async weighings(@CurrentUser() user: AuthenticatedUser, @Query() q: PeriodQuery) {
    await this.actif();
    return this.sante.weighings(user.id, q);
  }

  @Post('weighings')
  async createWeighing(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateWeighingDto,
  ) {
    await this.actif();
    return this.sante.createWeighing(user.id, dto);
  }

  @Patch('weighings/:id')
  async updateWeighing(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateWeighingDto,
  ) {
    await this.actif();
    return this.sante.updateWeighing(user.id, id, dto);
  }

  @Delete('weighings/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteWeighing(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.actif();
    await this.sante.deleteWeighing(user.id, id);
  }

  @Get('heights')
  @ApiOperation({ summary: 'Mes mesures de taille (suivi de taille)' })
  async heights(@CurrentUser() user: AuthenticatedUser) {
    await this.actif();
    return this.sante.heights(user.id);
  }

  @Post('heights')
  @ApiOperation({ summary: 'Noter une taille ; la dernière devient celle du compte' })
  async createHeight(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateHeightDto) {
    await this.actif();
    return this.sante.createHeight(user.id, dto);
  }

  @Patch('heights/:id')
  async updateHeight(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateHeightDto,
  ) {
    await this.actif();
    return this.sante.updateHeight(user.id, id, dto);
  }

  @Delete('heights/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteHeight(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.actif();
    await this.sante.deleteHeight(user.id, id);
  }

  @Get('reminders')
  @ApiOperation({ summary: 'Mes rappels de sport' })
  async reminders(@CurrentUser() user: AuthenticatedUser) {
    await this.actif();
    return this.sante.reminders(user.id);
  }

  @Post('reminders')
  async createReminder(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateReminderDto,
  ) {
    await this.actif();
    return this.sante.createReminder(user.id, dto);
  }

  @Patch('reminders/:id')
  async updateReminder(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateReminderDto,
  ) {
    await this.actif();
    return this.sante.updateReminder(user.id, id, dto);
  }

  @Delete('reminders/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteReminder(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.actif();
    await this.sante.deleteReminder(user.id, id);
  }

  @Get('people')
  @ApiOperation({
    summary:
      'Les membres dont je vois quelque chose : partagé avec le foyer, ou enfant suivi',
  })
  async people(@CurrentUser() user: AuthenticatedUser) {
    await this.actif();
    return this.sante.people(user);
  }

  @Get('people/:id')
  @ApiOperation({ summary: 'Ce que je vois d’un membre (404 si rien n’est partagé)' })
  async person(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.actif();
    return this.sante.person(user, id);
  }

  @Get('children')
  @ApiOperation({
    summary:
      'Les enfants que je peux régler : tous si je gère les membres, sinon ceux que je suis',
  })
  async children(@CurrentUser() user: AuthenticatedUser) {
    await this.actif();
    return this.sante.children(user);
  }

  @Put('children/:id')
  @ApiOperation({ summary: 'Qui suit un enfant, et ce qu’on suit' })
  async updateChild(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateChildDto,
  ) {
    await this.actif();
    return this.sante.updateChild(user, id, dto);
  }
}
