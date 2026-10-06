export function validateOtpEnvironment(env: Record<string, unknown>) {
  const token =
    String(env.SPARROW_TOKEN ?? '').trim() ||
    String(env.SMS_API_TOKEN ?? '').trim();
  const sender = String(env.SPARROW_FROM ?? '').trim();
  const endpoint = String(env.SPARROW_URL ?? '').trim();
  const key = String(env.OTP_HMAC_SECRET ?? '').trim();
  if (!token) throw new Error('SPARROW_TOKEN or SMS_API_TOKEN is required');
  if (!sender) throw new Error('SPARROW_FROM is required');
  if (!endpoint) throw new Error('SPARROW_URL is required');
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    throw new Error('SPARROW_URL must be a valid HTTPS URL');
  }
  if (
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    throw new Error(
      'SPARROW_URL must be an HTTPS URL without credentials, query or fragment',
    );
  }
  if (
    !/^[A-Za-z0-9+/]{43}=$/.test(key) ||
    Buffer.from(key, 'base64').length !== 32
  ) {
    throw new Error('OTP_HMAC_SECRET must be a base64 32-byte key');
  }
  return {
    SPARROW_TOKEN: token,
    SPARROW_FROM: sender,
    SPARROW_URL: endpoint,
    OTP_HMAC_SECRET: key,
  };
}
