import {
  IsArray,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class PurchaseItemDto {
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
}

export class CreatePurchaseDto {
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
