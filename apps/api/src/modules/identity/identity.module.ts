import { EnrollmentVerificationService } from './enrollment-verification.service.js';
import { FamilyService } from './family.service.js';
import { FamilyController } from './family.controller.js';
import { FamilyLinkSchema, FamilySendLimitSchema } from './family.schema.js';
import { AuthModule } from '../auth/auth.module.js';
import { VitalsService } from './vitals.service.js';
import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { PassportModule } from '@nestjs/passport';

import { Member, MemberSchema } from './member.schema.js';
import { MembersController } from './members.controller.js';
import { MembersService } from './members.service.js';
import { MemberCardService } from './member-card.service.js';
import { RewardsModule } from '../rewards/reward.module.js';
import { OrganizationsModule } from '../organizations/organizations.module.js';

@Module({
  imports: [
    OrganizationsModule,
    AuthModule,
    PassportModule.register({
      defaultStrategy: 'jwt',
    }),

    RewardsModule,

    MongooseModule.forFeature([
      { name: 'FamilyLink', schema: FamilyLinkSchema },
      { name: 'FamilySendLimit', schema: FamilySendLimitSchema },
      {
        name: Member.name,
        schema: MemberSchema,
      },
    ]),
  ],

  controllers: [MembersController, FamilyController],

  providers: [
    EnrollmentVerificationService,
    MembersService,
    MemberCardService,
    VitalsService,
    FamilyService,
  ],

  exports: [
    MongooseModule,
    MembersService,
    VitalsService,
    EnrollmentVerificationService,
  ],
})
export class IdentityModule {}
