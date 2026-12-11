import { ApiProperty, ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';
import { HEURE } from '../calculs';

export class UpdateProfileDto {
  @ApiPropertyOptional({ enum: ['HOMME', 'FEMME', 'AGE', 'PERSO'], nullable: true })
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsIn(['HOMME', 'FEMME', 'AGE', 'PERSO'])
  waterReference?: string | null;

  @ApiPropertyOptional({
    description: 'Mon objectif, en ml (repère PERSO).',
    nullable: true,
  })
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsInt()
  @Min(500)
  @Max(5000)
  waterGoalMl?: number | null;

  @ApiPropertyOptional() @IsOptional() @IsBoolean() sportBoost?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() waterReminders?: boolean;

  @ApiPropertyOptional({ description: 'Début de la journée, en minutes depuis minuit.' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1439)
  dayStart?: number;

  @ApiPropertyOptional({ description: 'Fin de la journée, en minutes depuis minuit.' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1440)
  dayEnd?: number;

  @ApiPropertyOptional({ description: 'Au plus souvent, en minutes.' })
  @IsOptional()
  @IsInt()
  @Min(30)
  @Max(480)
  reminderEvery?: number;

  @ApiPropertyOptional({
    nullable: true,
    description: 'La taille du compte (user.heightCm) : la même que dans Mon compte.',
  })
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsInt()
  @Min(40)
  @Max(250)
  heightCm?: number | null;

  @ApiPropertyOptional({
    description: 'Le suivi de taille. Il faut avoir déclaré son sexe et sa taille pour l’activer.',
  })
  @IsOptional()
  @IsBoolean()
  heightTracking?: boolean;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsNumber()
  @Min(20)
  @Max(300)
  targetKg?: number | null;

  @ApiPropertyOptional({ enum: ['DOUX', 'REGULIER', 'SANS_DATE'] })
  @IsOptional()
  @IsIn(['DOUX', 'REGULIER', 'SANS_DATE'])
  pace?: string;

  @ApiPropertyOptional() @IsOptional() @IsBoolean() sporty?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() shareDrinks?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() shareWeight?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() shareSport?: boolean;
}

export class CreateDrinkDto {
  @ApiPropertyOptional({
    description: 'Identifiant choisi par le téléphone, pour un ajout fait hors ligne.',
  })
  @IsOptional()
  @IsUUID()
  id?: string;

  @ApiProperty({ example: '2026-12-09T14:05:00Z' })
  @IsDateString()
  at!: string;

  @ApiProperty({ example: 250 })
  @IsInt()
  @Min(10)
  @Max(3000)
  ml!: number;
}

export class UpdateDrinkDto extends PartialType(
  OmitType(CreateDrinkDto, ['id'] as const),
) {}

export class CreateWeighingDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  id?: string;

  @ApiProperty() @IsDateString() at!: string;

  @ApiProperty({ example: 78.4 })
  @IsNumber()
  @Min(2)
  @Max(400)
  kg!: number;

  @ApiPropertyOptional({ nullable: true, example: 86 })
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsNumber()
  @Min(30)
  @Max(250)
  waistCm?: number | null;

  @ApiPropertyOptional({ enum: ['MANUEL', 'HEALTH_CONNECT'] })
  @IsOptional()
  @IsIn(['MANUEL', 'HEALTH_CONNECT'])
  source?: string;
}

export class UpdateWeighingDto extends PartialType(
  OmitType(CreateWeighingDto, ['id'] as const),
) {}

export class CreateHeightDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  id?: string;

  @ApiProperty() @IsDateString() at!: string;

  @ApiProperty({ example: 152.5 })
  @IsNumber()
  @Min(30)
  @Max(250)
  cm!: number;
}

export class UpdateHeightDto extends PartialType(
  OmitType(CreateHeightDto, ['id'] as const),
) {}

export class CreateReminderDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  id?: string;

  @ApiProperty({ example: 'Course à pied' })
  @IsString()
  @Length(1, 60)
  name!: string;

  @ApiProperty({
    description: 'Lundi = 1, mardi = 2, mercredi = 4 … dimanche = 64.',
    example: 21,
  })
  @IsInt()
  @Min(1)
  @Max(127)
  days!: number;

  @ApiProperty({
    description: 'Sept heures « H:MM », du lundi au dimanche.',
    example: ['18:30', '18:30', '18:30', '18:30', '18:30', '18:30', '18:30'],
  })
  @IsArray()
  @ArrayMinSize(7)
  @ArrayMaxSize(7)
  @Matches(HEURE, { each: true })
  times!: string[];

  @ApiPropertyOptional() @IsOptional() @IsBoolean() sameTime?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() active?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  position?: number;
}

export class UpdateReminderDto extends PartialType(
  OmitType(CreateReminderDto, ['id'] as const),
) {}

export class UpdateChildDto {
  @ApiPropertyOptional({ description: 'Les adultes qui suivent l’enfant.' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsUUID('all', { each: true })
  followers?: string[];

  @ApiPropertyOptional() @IsOptional() @IsBoolean() drinks?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() sport?: boolean;
  @ApiPropertyOptional({ description: 'La courbe seulement : ni IMC ni objectif.' })
  @IsOptional()
  @IsBoolean()
  weight?: boolean;
}

export class PeriodQuery {
  @ApiPropertyOptional() @IsOptional() @IsDateString() from?: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() to?: string;
}
