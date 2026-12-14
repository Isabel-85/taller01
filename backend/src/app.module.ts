import { AuthModule } from './auth/auth.module';
import { RolModule } from './rol/rol.module';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Module } from '@nestjs/common';
import { createObserveModule } from '@nestjs/observe';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PersonaModule } from './persona/persona.module';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [AuthModule, RolModule, 
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '../.env',
    }),

    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        type: 'postgres',
        host: configService.get<string>('DB_HOST') ?? 'localhost',
        port: 5433,
        username: configService.get<string>('DB_USER') ?? 'biblioteca',
        password: configService.getOrThrow<string>('POSTGRES_PASSWORD'),
        database: configService.get<string>('DB_NAME') ?? 'biblioteca_db',
        autoLoadEntities: true,
        synchronize: false,
      }),
    }),

    ObserveModule.forRoot({
      appKey: process.env.OBSERVE_APP_KEY ?? 'YOUR_APP_KEY',
      appSecret: process.env.OBSERVE_APP_SECRET ?? 'YOUR_APP_SECRET',
      serviceId: 'backend',
    }),

    PersonaModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule { }

