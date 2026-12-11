import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID, Matches, MaxLength } from 'class-validator';

export class QrLoginDto {
  @ApiProperty({ description: 'Le jeton `connexion` du QR code de « Mon compte ».' })
  @IsString()
  @Matches(/^[A-Za-z0-9_-]{32,64}$/)
  token!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  deviceId?: string;

  @ApiPropertyOptional({ example: 'Pixel 8' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  deviceName?: string;

  @ApiPropertyOptional({ example: '0.17.0' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  appVersion?: string;
}
