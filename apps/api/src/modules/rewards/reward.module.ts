import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { Reward, RewardSchema } from './reward.schema.js';
import { RewardsService } from './rewards.service.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: Reward.name,
        schema: RewardSchema,
      },
    ]),
  ],

  providers: [RewardsService],

  exports: [RewardsService],
})
export class RewardsModule {}