import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Member, MemberSchema } from '../identity/member.schema.js';
import { membershipSchema, organizationSchema } from './organization.schema.js';
import { OrganizationsService } from './organizations.service.js';
import { OrganizationsController } from './organizations.controller.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: 'Organization', schema: organizationSchema },
      { name: 'OrganizationMembership', schema: membershipSchema },
      { name: Member.name, schema: MemberSchema },
    ]),
  ],
  providers: [OrganizationsService],
  controllers: [OrganizationsController],
  exports: [OrganizationsService, MongooseModule],
})
export class OrganizationsModule {}
