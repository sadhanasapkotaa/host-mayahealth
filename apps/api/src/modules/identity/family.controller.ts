import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { FamilyService } from './family.service.js';
import { FamilyLabelDto, InviteFamilyDto } from './family.dto.js';

type MemberRequest = { user: { memberId: string } };
@Controller('members/family')
@UseGuards(JwtAuthGuard)
export class FamilyController {
  constructor(private readonly family: FamilyService) {}
  @Get('invitations')
  invitations(@Req() req: MemberRequest) {
    return this.family.invitations(req.user.memberId);
  }
  @Post('invitations')
  invite(@Req() req: MemberRequest, @Body() body: InviteFamilyDto) {
    return this.family.invite(req.user.memberId, body);
  }
  @Post('invitations/:id/resend')
  resend(@Req() req: MemberRequest, @Param('id') id: string) {
    return this.family.resend(req.user.memberId, id);
  }
  @Post('invitations/:id/accept')
  accept(
    @Req() req: MemberRequest,
    @Param('id') id: string,
    @Body() body: FamilyLabelDto,
  ) {
    return this.family.accept(req.user.memberId, id, body.relationship);
  }
  @Post('invitations/:id/decline')
  decline(@Req() req: MemberRequest, @Param('id') id: string) {
    return this.family.decline(req.user.memberId, id);
  }
  @Post('invitations/:id/cancel')
  cancel(@Req() req: MemberRequest, @Param('id') id: string) {
    return this.family.cancel(req.user.memberId, id);
  }
  @Patch('connections/:id')
  label(
    @Req() req: MemberRequest,
    @Param('id') id: string,
    @Body() body: FamilyLabelDto,
  ) {
    return this.family.updateLink(
      req.user.memberId,
      id,
      body.relationship ?? '',
    );
  }
  @Delete('connections/:id')
  unlink(@Req() req: MemberRequest, @Param('id') id: string) {
    return this.family.updateLink(req.user.memberId, id, '', true);
  }
}
