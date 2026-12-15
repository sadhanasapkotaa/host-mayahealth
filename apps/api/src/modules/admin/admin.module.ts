import { Module } from '@nestjs/common';
import { StaffAuthModule } from '../staff/staff-auth.module.js';
import { OrganizationsModule } from '../organizations/organizations.module.js';
import { AdminController, StaffAdminGuard } from './admin.controller.js';

import { CampaignsModule } from '../campaigns/campaigns.module.js';
import { CampaignAdminController, CampaignPublisherGuard } from './campaign-admin.controller.js';

@Module({
  imports: [StaffAuthModule, OrganizationsModule, CampaignsModule],
  controllers: [AdminController, CampaignAdminController],
  providers: [StaffAdminGuard, CampaignPublisherGuard],
})
export class AdminModule {}
