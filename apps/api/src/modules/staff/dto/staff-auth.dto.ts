import { IsEmail, IsIn, IsString, MinLength } from 'class-validator';
import { STAFF_ROLES } from '././../staff.schema.js';
import type { StaffRole } from '././../staff.schema.js';

export class StaffRegisterDto {
  @IsString()
  @MinLength(2)
  fullName: string;

  @IsEmail()
  email: string;

  @IsString()
  @MinLength(12)
  password: string;

  @IsString()
  pharmacyId: string;

  @IsString()
  pharmacyName: string;

  @IsIn(STAFF_ROLES)
  role: StaffRole;
}

export class StaffLoginDto {
  @IsEmail()
  email: string;

  @IsString()
  password: string;

  @IsString()
  pharmacyId: string;
}