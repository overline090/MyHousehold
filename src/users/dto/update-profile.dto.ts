import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsHexColor,
  IsIn,
  IsInt,
  IsOptional,
  Max,
  Min,
  IsString,
  Length,
  ValidateIf,
} from 'class-validator';

import { IsUsername } from '../username';

export class UpdateProfileDto {
  @ApiPropertyOptional({ example: 'marie', description: 'Changer d’identifiant : celui de la connexion.' })
  @IsOptional()
  @IsUsername()
  username?: string;

  @ApiPropertyOptional({ example: 'Marie' })
  @IsOptional()
  @IsString()
  @Length(1, 60)
  firstName?: string;

  @ApiPropertyOptional({ example: 'Dupont' })
  @IsOptional()
  @IsString()
  @Length(1, 60)
  lastName?: string;

  @ApiPropertyOptional({
    example: '1986-03-12',
    description: 'null efface la date : on ne force personne à la déclarer.',
    nullable: true,
  })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsDateString()
  birthDate?: string | null;

  @ApiPropertyOptional({
    enum: ['HOMME', 'FEMME'],
    nullable: true,
    description: 'Facultatif, mais requis pour l’IMC, le poids de forme et le suivi de taille. null l’efface.',
  })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsIn(['HOMME', 'FEMME'])
  sex?: 'HOMME' | 'FEMME' | null;

  @ApiPropertyOptional({
    example: 172,
    nullable: true,
    description: 'La taille en cm. Facultative, mais requise pour l’IMC et le suivi de taille. null l’efface.',
  })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsInt({ message: 'La taille se dit en centimètres entiers.' })
  @Min(40)
  @Max(250)
  heightCm?: number | null;

  @ApiPropertyOptional({ example: 'fr-FR' })
  @IsOptional()
  @IsString()
  @Length(2, 10)
  locale?: string;

  @ApiPropertyOptional({ example: 'Europe/Paris' })
  @IsOptional()
  @IsString()
  timezone?: string;

  @ApiPropertyOptional({ example: '#0F766E', description: 'Couleur à défaut de photo' })
  @IsOptional()
  @IsHexColor()
  avatarColor?: string;
}
