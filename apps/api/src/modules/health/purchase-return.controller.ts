import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  NotFoundException,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { IsUUID } from 'class-validator';
import { Model } from 'mongoose';
import { StaffJwtGuard } from '../staff/staff-jwt.guard.js';
import type { StaffAuthUser } from '../staff/staff-auth.service.js';
import { WalletService } from '../rewards/wallet.service.js';
import { Purchase } from './purchase.schema.js';

class ConfirmedReturnDto {
  @IsUUID('4') returnId: string;
}

@Controller('health/purchases')
@UseGuards(StaffJwtGuard)
export class PurchaseReturnController {
  constructor(
    @InjectModel(Purchase.name) private readonly purchases: Model<Purchase>,
    private readonly wallet: WalletService,
  ) {}

  @Post(':id/confirmed-full-return')
  async fullReturn(
    @Param('id') id: string,
    @Body() dto: ConfirmedReturnDto,
    @Req() req: { user: StaffAuthUser },
  ) {
    if (req.user.role !== 'admin') throw new ForbiddenException();
    if (!/^[a-f0-9]{24}$/.test(id))
      throw new BadRequestException('Invalid purchase ID');
    const purchase = await this.purchases
      .findOne({ _id: id, pharmacyId: req.user.pharmacyId })
      .select('memberId pointsEarned')
      .lean();
    if (!purchase) throw new NotFoundException('Purchase not found');
    const entry = await this.wallet.recordReturn(
      purchase.memberId,
      id,
      dto.returnId,
      'full',
      'full',
      req.user.staffId,
      purchase.pointsEarned,
    );
    return { returnId: dto.returnId, purchaseId: id, recordedAt: entry.at };
  }
}
