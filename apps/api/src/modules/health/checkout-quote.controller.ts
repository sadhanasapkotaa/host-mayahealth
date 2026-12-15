import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { IsInt, IsMongoId, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { StaffJwtGuard } from '../staff/staff-jwt.guard.js';
import type { StaffAuthUser } from '../staff/staff-auth.service.js';
import { PurchaseSettlementService } from './purchase-settlement.service.js';

class CheckoutQuote {
  @IsMongoId() memberId: string;
  @IsInt() @Min(0) eligiblePaisa: number;
  @IsInt() @Min(0) paidPaisa: number;
  @IsOptional() @IsString() @MaxLength(40) voucherCode?: string;
}

@Controller('health/checkout')
@UseGuards(StaffJwtGuard)
export class CheckoutQuoteController {
  constructor(private readonly settlement: PurchaseSettlementService) {}

  @Post('quote')
  quote(@Req() req: { user: StaffAuthUser }, @Body() dto: CheckoutQuote) {
    return this.settlement.quote(dto.memberId, req.user.pharmacyId, dto.eligiblePaisa,
      dto.paidPaisa, dto.voucherCode);
  }
}
