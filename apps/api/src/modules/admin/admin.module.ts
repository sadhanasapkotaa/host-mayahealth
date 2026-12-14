import { Module } from '@nestjs/common';
import { StaffAuthModule } from '../staff/staff-auth.module.js';
import { OrganizationsModule } from '../organizations/organizations.module.js';
import { AdminController, StaffAdminGuard } from './admin.controller.js';

@Module({
  imports: [StaffAuthModule, OrganizationsModule],
  controllers: [AdminController],
  providers: [StaffAdminGuard],
})
export class AdminModule {}
