import { validNewPassword } from "@mayahealth/types/password";
import { normalizePhone } from "@mayahealth/types/phone";

export function validateEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export function validatePhone(value: string) {
  return normalizePhone(value) !== null;
}

export function validatePassword(value: string) {
  return validNewPassword(value);
}
