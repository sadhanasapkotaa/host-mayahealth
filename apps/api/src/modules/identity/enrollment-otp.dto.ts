import { Transform } from 'class-transformer';
import { Equals, IsString, IsUUID, Matches } from 'class-validator';
import { normalizePhone } from '../../common/phone.util.js';

export class EnrollmentOtpRequestDto {
  @Transform(({ value }) => normalizePhone(value))
  @IsString()
  @Matches(/^9[78]\d{8}$/)
  phone: string;
  @IsUUID() requestId: string;
  @Equals(true) consentAccepted: boolean;
}
export class EnrollmentOtpVerifyDto extends EnrollmentOtpRequestDto {
  @IsString() @Matches(/^\d{6}$/) otp: string;
}
