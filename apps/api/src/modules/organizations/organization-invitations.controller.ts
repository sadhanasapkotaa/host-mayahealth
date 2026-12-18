import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { ORGANIZATION_IMPORT_LIMIT } from '@mayahealth/types/customer';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { OrganizationInvitationsService } from './organization-invitations.service.js';

class ImportRow {
  @IsOptional() @IsString() @MaxLength(100) mayaId?: string;
  @IsOptional() @IsString() @MaxLength(32) phone?: string;
}

class ImportRoster {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(ORGANIZATION_IMPORT_LIMIT)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => ImportRow)
  rows: ImportRow[];
}

type MemberRequest = { user: { memberId: string } };

@Controller('organizations')
@UseGuards(JwtAuthGuard)
export class OrganizationInvitationsController {
  constructor(private readonly invitations: OrganizationInvitationsService) {}

  @Post(':id/member-import/preview')
  @HttpCode(200)
  preview(
    @Param('id') id: string,
    @Body() body: ImportRoster,
    @Req() req: MemberRequest,
  ) {
    return this.invitations.import(id, req.user.memberId, body.rows, false);
  }

  @Post(':id/member-import')
  @HttpCode(200)
  import(
    @Param('id') id: string,
    @Body() body: ImportRoster,
    @Req() req: MemberRequest,
  ) {
    return this.invitations.import(id, req.user.memberId, body.rows, true);
  }

  @Get(':id/invitations')
  @Header('Cache-Control', 'private, no-store')
  pending(@Param('id') id: string, @Req() req: MemberRequest) {
    return this.invitations.pending(id, req.user.memberId);
  }

  @Delete(':id/invitations/:invitationId')
  @HttpCode(204)
  revoke(
    @Param('id') id: string,
    @Param('invitationId') invitationId: string,
    @Req() req: MemberRequest,
  ) {
    return this.invitations.revoke(id, req.user.memberId, invitationId);
  }

  @Get('invitations/mine')
  @Header('Cache-Control', 'private, no-store')
  mine(@Req() req: MemberRequest) {
    return this.invitations.mine(req.user.memberId);
  }

  @Post('invitations/:id/accept')
  @HttpCode(204)
  accept(@Param('id') id: string, @Req() req: MemberRequest) {
    return this.invitations.accept(id, req.user.memberId);
  }
}
