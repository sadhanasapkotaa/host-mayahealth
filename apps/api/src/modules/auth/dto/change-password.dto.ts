import { IsNotEmpty, IsString } from 'class-validator';
import { SecurePassword } from './password-action.dto.js';

export class ChangePasswordDto {
  @IsString()
  @IsNotEmpty()
  currentPassword: string;

  @IsString()
  @SecurePassword()
  newPassword: string;
}
