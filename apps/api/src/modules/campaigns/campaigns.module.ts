import { Body, Controller, Get, Module, Post, Req, UseGuards } from '@nestjs/common';
import { IsIn, Matches } from 'class-validator';
import { MongooseModule } from '@nestjs/mongoose';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { OrganizationsModule } from '../organizations/organizations.module.js';
import { campaignSchema } from './campaign.schema.js';
import { CampaignsService } from './campaigns.service.js';
import { CampaignGrantsService } from './campaign-grants.service.js';
import { RewardsModule } from '../rewards/reward.module.js';

@Controller('members/me/offers')
@UseGuards(JwtAuthGuard)
class OffersController {
  constructor(private readonly campaigns: CampaignsService) {}
  @Get() async offers(@Req() req: { user: { memberId: string } }) {
    const { memberId } = req.user;
    const offers = await this.campaigns.offers(memberId);
    await this.campaigns.recordOfferDeliveries(memberId, offers);
    return offers;
  }
}
class LinkToken {
  @Matches(/^[a-f0-9]{64}$/) token: string;
}
class ClaimLink extends LinkToken {
  @IsIn(['web', 'app']) channel: 'web' | 'app';
}

@Controller('campaign-links')
class CampaignLinkHandoffController {
  constructor(private readonly campaigns: CampaignsService) {}

  @Post('handoff')
  handoff(@Body() dto: LinkToken) {
    return this.campaigns.startLinkHandoff(dto.token);
  }
}

@Controller('members/me/campaign-links')
@UseGuards(JwtAuthGuard)
class CampaignLinksController {
  constructor(private readonly campaigns: CampaignsService) {}

  @Post('claim')
  claim(@Req() req: { user: { memberId: string } }, @Body() dto: ClaimLink) {
    return this.campaigns.claimLink(req.user.memberId, dto.token, dto.channel);
  }
}
@Module({
  imports: [
    OrganizationsModule,
    RewardsModule,
    MongooseModule.forFeature([{ name: 'Campaign', schema: campaignSchema }]),
  ],
  controllers: [OffersController, CampaignLinksController, CampaignLinkHandoffController],
  providers: [CampaignsService, CampaignGrantsService],
  exports: [CampaignsService, CampaignGrantsService, RewardsModule],
})
export class CampaignsModule {}
