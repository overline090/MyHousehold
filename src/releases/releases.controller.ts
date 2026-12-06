import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Public } from '../auth/decorators/public.decorator';
import { INTERVALLE_MINIMAL_TELEPHONE_MS, ReleasesService } from './releases.service';

@ApiTags('releases')
@Controller()
export class ReleasesController {
  constructor(private readonly releases: ReleasesService) {}

  /**
   * Public : l'app doit pouvoir l'interroger avant toute connexion, et
   * c'est son serveur qui lui dit quelle version installer.
   *
   * Avec `check=true` — « Vérifier » dans l'app —, le serveur revérifie
   * d'abord les publications, pour lui comme pour l'app : au plus une fois
   * par minute, puisque n'importe qui peut le demander.
   */
  @Public()
  @Get('app-release')
  @ApiOperation({ summary: 'Version de l’application attendue par ce serveur' })
  @ApiQuery({ name: 'check', required: false, description: '« true » : revérifier les publications avant de répondre' })
  async appRelease(@Query('check') check?: string) {
    if (check === 'true' || check === '1') {
      await this.releases.checkNow(INTERVALLE_MINIMAL_TELEPHONE_MS);
    }
    return this.releases.appRelease();
  }
}
