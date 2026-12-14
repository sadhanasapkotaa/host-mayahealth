import { Module } from '@nestjs/common';
import { ConditionalModule, ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateEnvironment } from './prescription.config.js';

import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AdminModule } from './modules/admin/admin.module.js';

import { AuthModule } from './modules/auth/auth.module.js';
import { IdentityModule } from './modules/identity/identity.module.js';
import { HealthModule } from './modules/health/health.module.js';
import { AiModule } from './modules/ai/ai.module.js';
import { StaffAuthModule } from './modules/staff/staff-auth.module.js';
import { MidasCustomersModule } from './modules/midas/customers/customers.module.js';
import { MidasModule } from './modules/midas/midas.module.js';
import {
  enableLocalGuardProbes,
  LocalGuardProbeModule,
} from './modules/midas/local-guard-probe.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnvironment,
      envFilePath: [
        join(dirname(fileURLToPath(import.meta.url)), '../.env'),
        '/vercel/share/.env.project',
      ],
    }),

    MongooseModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        uri: configService.getOrThrow<string>('MONGODB_URI'),
      }),
    }),

    IdentityModule,
    AdminModule,
    AuthModule,
    HealthModule,
    AiModule,
    StaffAuthModule,
    MidasModule,
    MidasCustomersModule,
    ConditionalModule.registerWhen(LocalGuardProbeModule, enableLocalGuardProbes),
  ],

  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
