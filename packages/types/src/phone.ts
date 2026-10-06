export function normalizePhone(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const phone = raw.trim();
  if (!/^(?:\+?977)?9[78]\d{8}$/.test(phone)) return null;
  return phone.slice(-10);
}

export function maskPhone(raw: unknown): string {
  const phone = normalizePhone(raw);
  return phone ? `${phone.slice(0, 2)}******${phone.slice(-2)}` : "invalid";
}
