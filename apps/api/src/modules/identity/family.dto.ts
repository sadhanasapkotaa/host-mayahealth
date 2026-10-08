import { Transform } from 'class-transformer';
import { IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { normalizePhone } from '../../common/phone.util.js';

export class FamilyLabelDto {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  @Transform(({ value }) =>
    typeof value === 'string'
      ? value.trim()
      : value === null
        ? undefined
        : value,
  )
  relationship?: string;
}
export class InviteFamilyDto extends FamilyLabelDto {
  @IsString()
  @Matches(/^9[78]\d{8}$/, { message: 'Enter a valid Nepal mobile number' })
  @Transform(({ value }) =>
    typeof value === 'string' ? (normalizePhone(value) ?? value) : value,
  )
  phone: string;
}
