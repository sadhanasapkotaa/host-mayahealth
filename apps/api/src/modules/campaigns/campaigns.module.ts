import { Controller, Get, Module, Req, UseGuards } from '@nestjs/common';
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
  @Get() offers(@Req() req: { user: { memberId: string } }) {
    return this.campaigns.offers(req.user.memberId);
  }
}
@Module({
  imports: [
    OrganizationsModule,
    RewardsModule,
    MongooseModule.forFeature([{ name: 'Campaign', schema: campaignSchema }]),
  ],
  controllers: [OffersController],
  providers: [CampaignsService, CampaignGrantsService],
  exports: [CampaignsService, CampaignGrantsService, RewardsModule],
})
export class CampaignsModule {}
