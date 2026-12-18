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
import { StaffAuthService, type StaffAuthUser } from '../staff/staff-auth.service.js';
import { CampaignsService } from '../campaigns/campaigns.service.js';
import { CampaignGrantsService } from '../campaigns/campaign-grants.service.js';
import { WalletService } from '../rewards/wallet.service.js';
import { IsUUID, MinLength } from 'class-validator';

@Injectable()
export class CampaignPublisherGuard implements CanActivate {
  constructor(private readonly staff: StaffAuthService) {}
  canActivate(context: ExecutionContext) {
    return this.staff.canManageCampaigns(
      context.switchToHttp().getRequest<StaffRequest>().user,
    );
  }
}
type StaffRequest = { user: StaffAuthUser };
class Version {
  @IsInt() @Min(1) version: number;
}
class Draft {
  @Allow() input: unknown;
  @Allow() form?: unknown;
}
class Edit extends Draft {
  @IsInt() @Min(1) version: number;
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
class GrantSelection {
  @IsInt() @Min(1) revision: number;
  @IsOptional() @IsString() @MinLength(1) @MaxLength(100) mayaId?: string;
}
class GrantStart extends GrantSelection {
  @IsUUID('4') runId: string;
}
@Controller('admin/campaigns')
@UseGuards(StaffJwtGuard, CampaignPublisherGuard)
export class CampaignAdminController {
  constructor(
    private readonly campaigns: CampaignsService,
    private readonly grants: CampaignGrantsService,
    private readonly wallet: WalletService,
  ) {}
  @Get('wallet-audit/:source')
  audit(@Param('source') source: string) {
    return this.wallet.audit(source);
  }
  @Post(':id/links')
  createLink(@Param('id') id: string, @Body() dto: Version) {
    return this.campaigns.createLink(id, dto.version);
  }
  @Get(':id/grant-runs')
  runs(@Param('id') id: string) {
    return this.grants.list(id);
  }
  @Post(':id/grant-preview')
  grantPreview(@Param('id') id: string, @Body() dto: GrantSelection) {
    return this.grants.preview(
      id,
      dto.revision,
      dto.mayaId?.trim() || undefined,
    );
  }
  @Post(':id/grant-runs')
  startGrant(
    @Param('id') id: string,
    @Body() dto: GrantStart,
    @Req() req: StaffRequest,
  ) {
    return this.grants.start(
      id,
      dto.revision,
      dto.runId,
      req.user.staffId,
      dto.mayaId?.trim() || undefined,
    );
  }
  @Post(':id/grant-runs/:runId/advance')
  advanceGrant(
    @Param('id') id: string,
    @Param('runId') runId: string,
    @Req() req: StaffRequest,
  ) {
    return this.grants.advance(id, runId, req.user.staffId);
  }
  @Get() list() {
    return this.campaigns.list();
  }
  @Get(':id/analysis') analysis(@Param('id') id: string) {
    return this.campaigns.analysis(id);
  }
  @Post() create(@Body() dto: Draft, @Req() req: StaffRequest) {
    return this.campaigns.save(dto.input, req.user.staffId, undefined, undefined, dto.form);
  }
  @Post(':id/draft') edit(
    @Param('id') id: string,
    @Body() dto: Edit,
    @Req() req: StaffRequest,
  ) {
    return this.campaigns.save(dto.input, req.user.staffId, id, dto.version, dto.form);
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
