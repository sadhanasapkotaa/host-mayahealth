import { IsIn, IsString, MinLength } from 'class-validator';

export class StaffPreferencesDto {
  @IsIn(['en', 'ne'])
  preferredLanguage: 'en' | 'ne';
}

export class AddStaffDto {
  @IsString()
  @MinLength(2)
  fullName: string;
}

export class ChangePasswordDto {
  @IsString()
  @MinLength(1)
  currentPassword: string;

  @IsString()
  @MinLength(12)
  newPassword: string;
}

export class StaffLoginDto {
  @IsString()
  staffId: string;

  @IsString()
  password: string;
}

export class StaffTokenDto {
  @IsString()
  refreshToken: string;
}
