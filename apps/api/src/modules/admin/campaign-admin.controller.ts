import {
  Body,
  CanActivate,
  Controller,
  ExecutionContext,
  Get,
  Injectable,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  Allow,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  IsDateString,
} from 'class-validator';
import { StaffJwtGuard } from '../staff/staff-jwt.guard.js';
import { StaffAdminGuard } from './admin.controller.js';
import { CampaignsService } from '../campaigns/campaigns.service.js';

@Injectable()
export class CampaignPublisherGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}
  canActivate(context: ExecutionContext) {
    const publisherIds = this.config
      .get<string>('CAMPAIGN_PUBLISHER_STAFF_IDS', '')
      .split(',')
      .map((id) => id.trim())
      .filter(Boolean);
    return publisherIds.includes(
      context.switchToHttp().getRequest<StaffRequest>().user.staffId,
    );
  }
}
type StaffRequest = { user: { staffId: string } };
class Version {
  @IsInt() @Min(1) version: number;
}
class Draft {
  @Allow() input: unknown;
}
class Edit extends Version {
  @Allow() input: unknown;
}
class Sample extends Version {
  @IsInt() @Min(0) @Max(1e12) eligiblePaisa: number;
  @IsInt() @Min(0) @Max(1e12) paidPaisa: number;
  @IsOptional() @IsString() @MaxLength(100) mayaId?: string;
  @IsOptional() @IsString() @MaxLength(100) pharmacyId?: string;
  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  date?: string;
  @IsOptional() @IsString() @MaxLength(40) voucherCode?: string;
}
@Controller('admin/campaigns')
@UseGuards(StaffJwtGuard, StaffAdminGuard, CampaignPublisherGuard)
export class CampaignAdminController {
  constructor(private readonly campaigns: CampaignsService) {}
  @Get() list() {
    return this.campaigns.list();
  }
  @Post() create(@Body() dto: Draft, @Req() req: StaffRequest) {
    return this.campaigns.save(dto.input, req.user.staffId);
  }
  @Post(':id/draft') edit(
    @Param('id') id: string,
    @Body() dto: Edit,
    @Req() req: StaffRequest,
  ) {
    return this.campaigns.save(dto.input, req.user.staffId, id, dto.version);
  }
  @Post(':id/preview') preview(@Param('id') id: string, @Body() dto: Sample) {
    return this.campaigns.preview(
      id,
      dto.version,
      dto.eligiblePaisa,
      dto.paidPaisa,
      dto,
    );
  }
  @Post(':id/publish') publish(
    @Param('id') id: string,
    @Body() dto: Version,
    @Req() req: StaffRequest,
  ) {
    return this.campaigns.publish(id, dto.version, req.user.staffId);
  }
  @Post(':id/pause') pause(
    @Param('id') id: string,
    @Body() dto: Version,
    @Req() req: StaffRequest,
  ) {
    return this.campaigns.pause(id, dto.version, req.user.staffId);
  }
}
