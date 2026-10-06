import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, Matches, MinLength } from 'class-validator';
import { normalizePhone } from '../../../common/phone.util.js';

export class RegisterDto {
  @IsString()
  @IsNotEmpty()
  fullName: string;

  @Transform(({ value }) => normalizePhone(value))
  @IsString()
  @Matches(/^9[78]\d{8}$/, { message: 'Enter a valid 10-digit mobile number' })
  phoneNumber: string;

  @IsString()
  @MinLength(8)
  password: string;
}
