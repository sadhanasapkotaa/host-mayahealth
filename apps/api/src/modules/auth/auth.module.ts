import { RewardsModule } from '../rewards/reward.module.js';
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { PassportModule } from '@nestjs/passport';

import { Member, MemberSchema } from '../identity/member.schema.js';

import { RefreshToken, RefreshTokenSchema } from './refresh-token.schema.js';

import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { RefreshTokenService } from './refresh-token.service.js';
import { JwtStrategy } from './strategies/jwt.strategy.js';
import {
  OtpChallenge,
  OtpChallengeSchema,
  OtpIpLimit,
  OtpIpLimitSchema,
} from './otp.schema.js';
import { OtpService } from './otp.service.js';
import { OTP_CHANNEL } from './otp-channel.js';
import { SparrowSmsService } from './sparrow-sms.service.js';
import { SparrowOtpChannel } from './sparrow-otp.channel.js';

import { OrganizationsModule } from '../organizations/organizations.module.js';

@Module({
  imports: [
    OrganizationsModule,
    RewardsModule,
    ConfigModule,

    PassportModule,

    MongooseModule.forFeature([
      { name: OtpChallenge.name, schema: OtpChallengeSchema },
      { name: OtpIpLimit.name, schema: OtpIpLimitSchema },
      {
        name: Member.name,
        schema: MemberSchema,
      },
      {
        name: RefreshToken.name,
        schema: RefreshTokenSchema,
      },
    ]),

    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.getOrThrow<string>('JWT_SECRET'),
        signOptions: {
          expiresIn: '15m',
        },
      }),
    }),
  ],

  controllers: [AuthController],

  providers: [
    OtpService,
    SparrowSmsService,
    { provide: OTP_CHANNEL, useClass: SparrowOtpChannel },
    AuthService,
    JwtStrategy,
    RefreshTokenService,
  ],

  exports: [AuthService, RefreshTokenService, OtpService, SparrowSmsService],
})
export class AuthModule {}
