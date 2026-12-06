import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsHexColor, IsIn, IsInt, IsObject, IsOptional, IsString, IsUUID, Length, Max, Min, ValidateIf } from 'class-validator';
import { EstUneIcone } from '../../common/icones/icone';

export class CreateFicheDto {
  @ApiProperty({ example: 'Pharmacie' })
  @IsString()
  @Length(1, 60)
  nom!: string;

  @ApiPropertyOptional({ nullable: true, example: 'medicament' })
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @EstUneIcone()
  icone?: string | null;

  @ApiPropertyOptional({ nullable: true, example: '#B91C1C' })
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsHexColor()
  couleur?: string | null;

  @ApiPropertyOptional({ enum: ['vide', 'pharmacie'], description: 'De quoi démarrer : une page vide, ou la pharmacie (scanner et symptômes).' })
  @IsOptional()
  @IsIn(['vide', 'pharmacie'])
  modele?: 'vide' | 'pharmacie';
}

export class UpdateFicheDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 60)
  nom?: string;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @EstUneIcone()
  icone?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsHexColor()
  couleur?: string | null;

  @ApiPropertyOptional({ description: 'Le contenu en cours d’écriture : { pages: [{ id, titre, blocs }] } (docs/api.md).' })
  @IsOptional()
  @IsObject()
  brouillon?: Record<string, unknown>;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(999)
  position?: number;
}

export class ApercuDto {
  @ApiProperty({ description: 'Le contenu à rendre, comme le brouillon.' })
  @IsObject()
  contenu!: Record<string, unknown>;
}

export class ScanApercuQuery {
  @IsUUID()
  tableau!: string;

  @IsString()
  @Length(1, 100)
  code!: string;
}

export class ScanPublicQuery {
  @IsString()
  @Length(1, 24)
  bloc!: string;

  @IsString()
  @Length(1, 100)
  code!: string;
}
