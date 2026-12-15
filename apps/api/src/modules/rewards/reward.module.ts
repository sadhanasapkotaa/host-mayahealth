import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { Reward, RewardSchema } from './reward.schema.js';
import { RewardsService } from './rewards.service.js';
import { WalletService } from './wallet.service.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: Reward.name,
        schema: RewardSchema,
      },
    ]),
  ],

  providers: [RewardsService, WalletService],

  exports: [RewardsService, WalletService, MongooseModule],
})
export class RewardsModule {}
