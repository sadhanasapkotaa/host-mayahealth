import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { PassportModule } from '@nestjs/passport';

import { Member, MemberSchema } from './member.schema';
import { MembersController } from './members.controller';
import { MembersService } from './members.service';
@Module({
  imports: [
    PassportModule.register({
      defaultStrategy: 'jwt',
    }),

    MongooseModule.forFeature([
      {
        name: Member.name,
        schema: MemberSchema,
      },
    ]),
  ],

  controllers: [
    MembersController,
  ],

  providers: [
    MembersService,
  ],

  exports: [
    MongooseModule,
    MembersService,
  ],
})
export class IdentityModule {}