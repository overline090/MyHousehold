import { Module } from '@nestjs/common';
import { PluginsModule } from '../plugins/plugins.module';
import { StockImagesService } from '../stock/images.service';
import { FichesController, FichesPubliquesController } from './fiches.controller';
import { FichesImagesService } from './fiches-images.service';
import { FichesService } from './fiches.service';

@Module({
  imports: [PluginsModule],
  controllers: [FichesController, FichesPubliquesController],
  providers: [FichesService, FichesImagesService, StockImagesService],
})
export class FichesModule {}
