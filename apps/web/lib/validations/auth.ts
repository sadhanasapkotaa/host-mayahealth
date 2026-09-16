export function validateEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export function validatePhone(value: string) {
  const digits = value.replace(/\D/g, "");
  const normalized =
    digits.length > 10 && digits.startsWith("977")
      ? digits.slice(3)
      : digits.length === 11 && digits.startsWith("0")
        ? digits.slice(1)
        : digits;

  return /^9\d{9}$/.test(normalized);
}

export function validatePassword(value: string) {
  return value.length >= 8;
}