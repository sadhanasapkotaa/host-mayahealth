import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  Matches,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { GENDERS, type Gender } from '../../identity/member.schema.js';

class AllergyDto {
  @IsIn(['medication', 'food', 'other'])
  type: 'medication' | 'food' | 'other';

  @IsString()
  @MaxLength(120)
  value: string;
}

export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  dateOfBirth?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  phone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  address?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  fullName?: string;

  @IsOptional()
  @IsIn(['en', 'ne'])
  preferredLanguage?: 'en' | 'ne';

  @IsOptional()
  @IsIn(GENDERS)
  gender?: Gender;

  @IsOptional()
  @IsIn(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown'])
  bloodGroup?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AllergyDto)
  allergies?: AllergyDto[];

  @IsOptional()
  @IsBoolean()
  allergiesConfirmed?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(3_000_000)
  avatarUrl?: string;
}
