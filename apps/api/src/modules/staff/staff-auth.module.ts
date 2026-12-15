import { Module } from '@nestjs/common';

import { ConfigModule } from '@nestjs/config';

import { PassportModule } from '@nestjs/passport';

import { MongooseModule } from '@nestjs/mongoose';

import { JwtModule } from '@nestjs/jwt';
import { RewardsModule } from '../rewards/reward.module.js';

import {
  Staff,
  StaffSchema,
} from './staff.schema.js';

import {
  StaffRefreshToken,
  StaffRefreshTokenSchema,
} from './staff-refresh-token.schema.js';

import {
  StaffAuthController,
} from './staff-auth.controller.js';

import {
  StaffAuthService,
} from './staff-auth.service.js';

import {
  StaffJwtStrategy,
} from './staff-jwt.strategy.js';

import {
  Medicine,
  MedicineSchema,
} from '../health/medicine.schema.js';

@Module({
  imports: [
    ConfigModule,

    PassportModule.register({
      defaultStrategy: 'staff-jwt',
    }),

    JwtModule.register({}),
    RewardsModule,

    MongooseModule.forFeature([
      {
        name: Staff.name,
        schema: StaffSchema,
      },

      {
        name: StaffRefreshToken.name,
        schema: StaffRefreshTokenSchema,
      },

      {
        name: Medicine.name,
        schema: MedicineSchema,
      },
    ]),
  ],

  controllers: [
    StaffAuthController,
  ],

  providers: [
    StaffAuthService,
    StaffJwtStrategy,
  ],

  exports: [
    StaffAuthService,
    StaffJwtStrategy,
  ],
})
export class StaffAuthModule {}
