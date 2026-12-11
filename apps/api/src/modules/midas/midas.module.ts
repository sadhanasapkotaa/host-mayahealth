import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { ThrottlerStorage } from '@nestjs/throttler/dist/throttler-storage.interface.js';
import { AuthController } from './auth/auth.controller.js';
import { AuthService } from './auth/auth.service.js';
import { SigningKeysService } from './auth/signing-keys.service.js';
import { PartnersService } from './partners/partners.service.js';
import { PARTNER_MODEL, partnerSchema } from './partners/partners.schema.js';
import {
  ASSERTION_MODEL,
  assertionSchema,
} from './auth/used-assertions.schema.js';
import { PartnerAuthGuard } from './auth/guards/partner-auth.guard.js';
import { ScopesGuard } from './auth/guards/scopes.guard.js';
import {
  limitSchema,
  LIMIT_MODEL,
  MongoTokenLimitStorage,
  TokenLimits,
} from './auth/token-limits.js';

@Module({
  imports: [
    ConfigModule,
    MongooseModule.forFeature([
      { name: PARTNER_MODEL, schema: partnerSchema },
      { name: ASSERTION_MODEL, schema: assertionSchema },
      { name: LIMIT_MODEL, schema: limitSchema },
    ]),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    SigningKeysService,
    PartnersService,
    PartnerAuthGuard,
    ScopesGuard,
    TokenLimits,
    { provide: ThrottlerStorage, useClass: MongoTokenLimitStorage },
  ],
  exports: [PartnerAuthGuard, ScopesGuard, SigningKeysService, PartnersService],
})
export class MidasModule {}
export { CurrentPartner } from './auth/decorators/current-partner.decorator.js';
export { RequireScopes } from './auth/decorators/require-scopes.decorator.js';
