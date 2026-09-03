import {
  Body,
  Controller,
  Get,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';

import { Request } from 'express';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

import { UpdateProfileDto } from '../auth/dto/update-profile.dto';
import { ChangePasswordDto } from '../auth/dto/change-password.dto';

import { MembersService } from './members.service';

interface AuthenticatedRequest extends Request {
  user: {
    memberId: string;
    mayaId: string;
  };
}

@Controller('members')
export class MembersController {
  constructor(
    private readonly membersService: MembersService,
  ) {}

  @UseGuards(JwtAuthGuard)
  @Get('me')
  getMe(@Req() request: AuthenticatedRequest) {
    return {
      memberId: request.user.memberId,
      mayaId: request.user.mayaId,
    };
  }

  @UseGuards(JwtAuthGuard)
  @Patch('me')
  updateProfile(
    @Req() request: AuthenticatedRequest,
    @Body() updateProfileDto: UpdateProfileDto,
  ) {
    return this.membersService.updateProfile(
      request.user.memberId,
      updateProfileDto,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Post('me/change-password')
  changePassword(
    @Req() request: AuthenticatedRequest,
    @Body() changePasswordDto: ChangePasswordDto,
  ) {
    return this.membersService.changePassword(
      request.user.memberId,
      changePasswordDto,
    );
  }

  @UseGuards(JwtAuthGuard)
@Patch('me/deactivate')
deactivateAccount(
  @Req() request: AuthenticatedRequest,
) {
  return this.membersService.deactivateAccount(
    request.user.memberId,
  );
}
}