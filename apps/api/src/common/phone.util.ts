export function normalizePhone(raw: string): string {
  const digits = String(raw ?? '').replace(/\D/g, '');

  if (digits.length > 10 && digits.startsWith('977')) {
    return digits.slice(3);
  }

  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }

  return digits;
}

export function isValidNepaliMobile(phone: string): boolean {
  return /^9\d{9}$/.test(phone);
}