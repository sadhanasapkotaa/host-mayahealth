import { Transform } from 'class-transformer';
import {
  IsDateString,
  IsEmail,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import type { CreateFamilyMember } from '@mayahealth/types/family';
import { normalizePhone } from '../../common/phone.util.js';

const optionalText = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() || undefined : value;
const trimmedText = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class CreateFamilyMemberDto implements CreateFamilyMember {
  @Transform(trimmedText)
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  fullName: string;

  @Transform(trimmedText)
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  relationship: string;

  @Transform(optionalText)
  @IsOptional()
  @IsEmail()
  @MaxLength(254)
  email?: string;

  @Transform(({ value }) => {
    const text = optionalText({ value });
    return typeof text === 'string' ? (normalizePhone(text) ?? text) : text;
  })
  @IsOptional()
  @IsString()
  @Matches(/^9[78]\d{8}$/, { message: 'Enter a valid Nepal mobile number' })
  phone?: string;

  @Transform(optionalText)
  @IsOptional()
  @IsDateString({ strict: true })
  dateOfBirth?: string;
}
