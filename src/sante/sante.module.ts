import { Module } from '@nestjs/common';
import { PluginsModule } from '../plugins/plugins.module';
import { SanteController } from './sante.controller';
import { SanteService } from './sante.service';

@Module({
  imports: [PluginsModule],
  controllers: [SanteController],
  providers: [SanteService],
})
export class SanteModule {}
