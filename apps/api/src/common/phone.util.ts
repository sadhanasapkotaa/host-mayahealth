export { normalizePhone, maskPhone } from '@mayahealth/types/phone';

export function isValidNepaliMobile(phone: string): boolean {
  return /^9[78]\d{8}$/.test(phone);
}
