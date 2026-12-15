import {
  IsArray,
  IsNumber,
  IsOptional,
  IsString,
  IsObject,
  IsUUID,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import type { PrescriptionReview } from '@mayahealth/types/prescription';

export class PurchaseItemDto {
  @IsOptional()
  @IsString()
  prescriptionLineId?: string;

  @IsOptional()
  @IsString()
  frequency?: string;

  @IsOptional()
  @IsString()
  dose?: string;

  @IsOptional()
  @IsString()
  duration?: string;
  @IsString()
  medicationId: string;

  @IsString()
  name: string;

  @IsOptional()
  @IsString()
  dosage?: string;

  @IsOptional()
  @IsString()
  form?: string;

  @IsNumber()
  @Min(1)
  quantity: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  lineAmount?: number;
}

export class CreatePurchaseDto {
  @IsOptional() @IsString() @MaxLength(40) voucherCode?: string;
  @IsOptional() @IsString() @MaxLength(64) quoteFingerprint?: string;
  @IsOptional()
  @IsNumber()
  @Min(0)
  pointsToRedeem?: number;
  @IsOptional()
  @IsUUID()
  checkoutKey?: string;
  @IsOptional()
  @IsObject()
  extractionReview?: PrescriptionReview;

  @IsOptional()
  @IsString()
  manualReason?: string;
  @IsString()
  memberId: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PurchaseItemDto)
  items: PurchaseItemDto[];

  @IsOptional()
  @IsNumber()
  @Min(0)
  totalAmount?: number;

  @IsNumber()
  @Min(0)
  originalEligibleBill: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  standardDiscount?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  customerPaidAmount?: number;
}
