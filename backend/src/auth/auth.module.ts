import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { Usuario } from './entities/usuario.entity';
import { UsuarioRol } from './entities/usuario-rol.entity';
import { VerificacionUsuario } from './entities/verificacion-usuario.entity';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtStrategy } from './jwt.strategy';
import { CodigoService } from './codigo.service';
import { MailService } from './mail.service';
import { RolesGuard } from './roles.guard';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { SesionController } from './sesion.controller';
import { SesionService } from './sesion.service';
import { AdminUsuariosController } from './admin-usuarios.controller';
import { AdminUsuariosService } from './admin-usuarios.service';

@Module({
  imports: [
    ConfigModule,
    TypeOrmModule.forFeature([Usuario, UsuarioRol, VerificacionUsuario]),
    PassportModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>('JWT_SECRET'),
        signOptions: { expiresIn: '30m' as const },
      }),
    }),

    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 60 }]),
  ],
  controllers: [
    AuthController,
    SesionController,
    AdminUsuariosController,
  ],
  providers: [AuthService, CodigoService, MailService, JwtStrategy, RolesGuard, SesionService, AdminUsuariosService,
    { provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AuthModule {}
