import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AppointmentVisibility, PushScope } from '@prisma/client';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Length,
  MaxLength,
} from 'class-validator';

export class LierCalDavDto {
  @ApiProperty({ example: 'https://cloud.dupont.fr' })
  @IsUrl({ require_tld: false, protocols: ['https', 'http'], require_protocol: true })
  @MaxLength(500)
  server!: string;

  @ApiProperty({ example: 'marie' })
  @IsString()
  @Length(1, 200)
  username!: string;

  @ApiProperty()
  @IsString()
  @Length(1, 500)
  password!: string;

  @ApiPropertyOptional({ example: 'Nextcloud' })
  @IsOptional()
  @IsString()
  @Length(1, 60)
  displayName?: string;
}

export class MotDePasseCalDavDto {
  @ApiProperty()
  @IsString()
  @Length(1, 500)
  password!: string;
}

export class DemarrerGoogleDto {
  @ApiPropertyOptional({ description: 'Pour reconnecter un compte déjà lié.' })
  @IsOptional()
  @IsUUID()
  accountId?: string;
}

export class TerminerGoogleDto {
  @ApiProperty({ description: 'L’adresse « http://localhost/?state=…&code=… » où Google a fini.' })
  @IsString()
  @Length(10, 4000)
  url!: string;
}

export class ReglagesAgendaDto {
  @ApiProperty({ description: 'Les agendas dont le foyer voit les créneaux.' })
  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  selected!: string[];

  @ApiProperty({ description: 'Le foyer ne voit que « Indisponible ».' })
  @IsBoolean()
  busyOnly!: boolean;

  @ApiProperty({ enum: AppointmentVisibility })
  @IsEnum(AppointmentVisibility)
  defaultVisibility!: AppointmentVisibility;

  @ApiProperty({ description: 'Avec le foyer, dans les deux sens.' })
  @IsBoolean()
  pushEnabled!: boolean;

  @ApiProperty({ enum: PushScope })
  @IsEnum(PushScope)
  pushScope!: PushScope;

  @ApiProperty({ enum: AppointmentVisibility })
  @IsEnum(AppointmentVisibility)
  pushVisibility!: AppointmentVisibility;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 60)
  displayName?: string;
}

export class ReponseSuppressionsDto {
  @ApiProperty({ enum: ['CONFIRM', 'KEEP'] })
  @IsIn(['CONFIRM', 'KEEP'])
  answer!: 'CONFIRM' | 'KEEP';
}

export class ClientGoogleDto {
  @ApiProperty({ example: '8125….apps.googleusercontent.com' })
  @IsString()
  @Length(10, 300)
  clientId!: string;

  @ApiProperty()
  @IsString()
  @Length(6, 300)
  clientSecret!: string;
}
