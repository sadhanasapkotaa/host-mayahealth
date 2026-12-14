import { Type } from 'class-transformer';
import {
  Equals,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class EnrollmentVitalsDto {
  @IsOptional() @IsNumber() @Min(0.01) systolic?: number;
  @IsOptional() @IsNumber() @Min(0.01) diastolic?: number;
  @IsOptional() @IsNumber() @Min(0.01) pulse?: number;
  @IsOptional() @IsNumber() @Min(0.01) randomBloodSugar?: number;
  @IsOptional() @IsNumber() @Min(0.01) weight?: number;
  @IsOptional() @IsNumber() @Min(0.01) @Max(100) spo2?: number;
}

export class VerifiedEnrollmentDto {
  @IsString() @MinLength(1) @MaxLength(2048) verificationProof: string;
  @IsUUID() requestId: string;
  @IsString() @MinLength(1) @MaxLength(120) fullName: string;
  @IsString() @MaxLength(20) phone: string;
  @Equals(true) consentAccepted: boolean;
}

export class EnrollmentDto extends VerifiedEnrollmentDto {
  @ValidateNested()
  @Type(() => EnrollmentVitalsDto)
  vitals: EnrollmentVitalsDto;
}
