import { IsBoolean, IsEmail, IsIn, IsString, Length, Matches, MaxLength, MinLength } from 'class-validator';

export class StaffPreferencesDto {
  @IsIn(['en', 'ne'])
  preferredLanguage: 'en' | 'ne';
}

export class AddStaffDto {
  @IsString()
  @MinLength(2)
  fullName: string;
}

const managedStaffRoles = ['admin', 'pharmacist'] as const;

class StaffAssignmentDto {
  @IsString() @Matches(/^[a-zA-Z0-9_-]{1,100}$/)
  pharmacyId: string;

  @IsString() @Length(1, 120) @Matches(/\S/)
  pharmacyName: string;

  @IsIn(managedStaffRoles)
  role: (typeof managedStaffRoles)[number];
}

export class CreateManagedStaffDto extends StaffAssignmentDto {
  @IsString() @Matches(/^[a-zA-Z0-9_-]{1,100}$/)
  staffId: string;

  @IsString() @Length(2, 120) @Matches(/\S/)
  fullName: string;

  @IsEmail() @MaxLength(254)
  email: string;

  @IsString() @MinLength(12)
  password: string;
}

export class UpdateManagedStaffDto extends StaffAssignmentDto {
  @IsBoolean()
  isActive: boolean;
}

export class UpdateCampaignPublisherDto {
  @IsBoolean()
  enabled: boolean;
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
