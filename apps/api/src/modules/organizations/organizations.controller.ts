import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { IsString, Length } from 'class-validator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { OrganizationsService } from './organizations.service.js';

export class AddOrganizationMemberDto {
  @IsString() @Length(1, 100) mayaId: string;
}
type MemberRequest = { user: { memberId: string } };

@Controller('organizations')
@UseGuards(JwtAuthGuard)
export class OrganizationsController {
  constructor(private readonly organizations: OrganizationsService) {}

  @Get('managed')
  managed(@Req() req: MemberRequest) {
    return this.organizations.directory(req.user.memberId);
  }

  @Get(':id/members')
  list(@Req() req: MemberRequest, @Param('id') id: string) {
    return this.organizations.roster(id, req.user.memberId);
  }

  @Post(':id/members')
  @HttpCode(204)
  add(
    @Req() req: MemberRequest,
    @Param('id') id: string,
    @Body() body: AddOrganizationMemberDto,
  ) {
    return this.organizations.add(id, req.user.memberId, body.mayaId);
  }

  @Delete(':id/members/:membershipId')
  @HttpCode(204)
  end(
    @Req() req: MemberRequest,
    @Param('id') id: string,
    @Param('membershipId') membershipId: string,
  ) {
    return this.organizations.end(id, req.user.memberId, membershipId);
  }
}
