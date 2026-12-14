import {
  Body,
  CanActivate,
  Controller,
  ExecutionContext,
  Get,
  Injectable,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { IsString, Length } from 'class-validator';
import { StaffJwtGuard } from '../staff/staff-jwt.guard.js';
import type { StaffAuthUser } from '../staff/staff-auth.service.js';
import { OrganizationsService } from '../organizations/organizations.service.js';

class CreateOrganizationDto {
  @IsString() @Length(1, 120) name: string;
  @IsString() @Length(1, 100) managerMayaId: string;
}

@Injectable()
export class StaffAdminGuard implements CanActivate {
  canActivate(context: ExecutionContext) {
    return (
      context.switchToHttp().getRequest<{ user: StaffAuthUser }>().user.role ===
      'admin'
    );
  }
}

@Controller('admin/organizations')
@UseGuards(StaffJwtGuard, StaffAdminGuard)
export class AdminController {
  constructor(private readonly organizations: OrganizationsService) {}
  @Get()
  list() {
    return this.organizations.directory();
  }
  @Post()
  create(
    @Req() req: { user: StaffAuthUser },
    @Body() body: CreateOrganizationDto,
  ) {
    return this.organizations.create(
      body.name,
      body.managerMayaId,
      req.user.staffId,
    );
  }
}
