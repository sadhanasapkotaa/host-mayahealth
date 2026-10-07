import { Transform } from 'class-transformer';
import {
  IsIn,
  IsString,
  Matches,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';
import type { OtpPurpose } from '@mayahealth/types/customer';
import { normalizePhone } from '../../../common/phone.util.js';

class OtpPhoneDto {
  @IsIn(['register', 'password_setup', 'password_reset'])
  purpose: OtpPurpose;

  @Transform(({ value }) => normalizePhone(value))
  @IsString({ message: 'Enter a valid Nepal mobile number' })
  @Matches(/^9[78]\d{8}$/, { message: 'Enter a valid Nepal mobile number' })
  phoneNumber: string;
}

export class RequestOtpDto extends OtpPhoneDto {
  @ValidateIf(
    (input: RequestOtpDto) =>
      input.purpose === 'register' || input.fullName !== undefined,
  )
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'Enter your full name' })
  @MinLength(1, { message: 'Enter your full name' })
  @MaxLength(120, { message: 'Enter your full name' })
  fullName?: string;
}

export class VerifyOtpDto extends OtpPhoneDto {
  @IsString({ message: 'Enter the 6-digit code' })
  @Matches(/^\d{6}$/, { message: 'Enter the 6-digit code' })
  otp: string;
}
