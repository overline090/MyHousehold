import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { HouseholdsModule } from '../households/households.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { ConnexionQrService } from './connexion-qr.service';
import { JwtStrategy } from './jwt.strategy';
import { PasswordService } from './password.service';
import { TokensService } from './tokens.service';

@Module({
  imports: [
    HouseholdsModule,
    PassportModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>('MH_JWT_SECRET'),
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, PasswordService, TokensService, JwtStrategy, ConnexionQrService],
  exports: [AuthService, TokensService, PasswordService],
})
export class AuthModule {}
