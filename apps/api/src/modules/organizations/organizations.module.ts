import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Member, MemberSchema } from '../identity/member.schema.js';
import { membershipSchema, organizationInvitationSchema, organizationSchema } from './organization.schema.js';
import { OrganizationsService } from './organizations.service.js';
import { OrganizationsController } from './organizations.controller.js';
import { OrganizationInvitationsController } from './organization-invitations.controller.js';
import { OrganizationInvitationsService } from './organization-invitations.service.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: 'Organization', schema: organizationSchema },
      { name: 'OrganizationMembership', schema: membershipSchema },
      { name: 'OrganizationInvitation', schema: organizationInvitationSchema },
      { name: Member.name, schema: MemberSchema },
    ]),
  ],
  providers: [OrganizationsService, OrganizationInvitationsService],
  controllers: [OrganizationsController, OrganizationInvitationsController],
  exports: [OrganizationsService, MongooseModule],
})
export class OrganizationsModule {}
