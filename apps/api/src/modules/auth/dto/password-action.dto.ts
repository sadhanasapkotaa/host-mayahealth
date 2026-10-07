import { IsString, Matches, ValidateBy } from 'class-validator';
import { validNewPassword } from '@mayahealth/types/password';

export function SecurePassword() {
  return ValidateBy({
    name: 'securePassword',
    validator: {
      validate: (value: unknown) =>
        typeof value === 'string' && validNewPassword(value),
      defaultMessage: () =>
        'Use at least 12 characters and no more than 72 UTF-8 bytes.',
    },
  });
}
export class PasswordActionDto {
  @IsString()
  @Matches(/^[a-f0-9]{64}$/)
  actionToken: string;

  @IsString()
  @SecurePassword()
  password: string;
}
