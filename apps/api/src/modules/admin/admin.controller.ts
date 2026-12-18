import {
  Body,
  CanActivate,
  Controller,
  ExecutionContext,
  ForbiddenException,
  Get,
  Injectable,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { IsBoolean, IsString, Length } from 'class-validator';
import { StaffJwtGuard } from '../staff/staff-jwt.guard.js';
import type { StaffAuthUser } from '../staff/staff-auth.service.js';
import { OrganizationsService } from '../organizations/organizations.service.js';

class CreateOrganizationDto {
  @IsString() @Length(1, 120) name: string;
  @IsString() @Length(1, 100) managerMayaId: string;
}

class OrganizationStatusDto {
  @IsBoolean() isActive: boolean;
}

@Injectable()
export class StaffAdminGuard implements CanActivate {
  canActivate(context: ExecutionContext) {
    const { role } = context.switchToHttp().getRequest<{ user: StaffAuthUser }>().user;
    return role === 'admin' || role === 'superadmin';
  }
}

@Controller('admin/organizations')
@UseGuards(StaffJwtGuard, StaffAdminGuard)
export class AdminController {
  constructor(private readonly organizations: OrganizationsService) {}
  @Get()
  list(@Query('includeInactive') includeInactive?: string) {
    return includeInactive === 'true'
      ? this.organizations.adminDirectory()
      : this.organizations.directory();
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

  @Patch(':id/status')
  setStatus(
    @Param('id') id: string,
    @Req() req: { user: StaffAuthUser },
    @Body() body: OrganizationStatusDto,
  ) {
    if (req.user.role !== 'superadmin')
      throw new ForbiddenException('Superadmin access required');
    return this.organizations.setActive(id, body.isActive);
  }
}
