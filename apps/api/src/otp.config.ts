import { normalizePhone } from './common/phone.util.js';

export const LOCAL_CUSTOMER_MAYA_ID = 'MAYA-LOCAL-CUSTOMER';
export const DEFAULT_LOCAL_CUSTOMER_PHONE = '9800000001';
export const DEFAULT_LOCAL_PHARMACIST_ID = 'pharmacist01';
export const LOCAL_PHARMACY_ID = 'city-care-01';
export const localOrganizationCustomers = [
  { mayaId: 'MAYA-LOCAL-MANAGER-A', phone: '9800000011', name: 'Local Manager A' },
  { mayaId: 'MAYA-LOCAL-MANAGER-B', phone: '9800000012', name: 'Local Manager B' },
  { mayaId: 'MAYA-LOCAL-SHARED', phone: '9800000013', name: 'Local Shared Member' },
  { mayaId: 'MAYA-LOCAL-OUTSIDER', phone: '9800000014', name: 'Local Independent Member' },
];

export function validateOtpEnvironment(env: Record<string, unknown>) {
  const value = env.USE_SMS === undefined ? 'true' : env.USE_SMS;
  if (value !== 'true' && value !== 'false')
    throw new Error('USE_SMS must be exactly true or false');
  const useSms = value === 'true';
  const key = String(env.OTP_HMAC_SECRET ?? '').trim();
  if (
    !/^[A-Za-z0-9+/]{43}=$/.test(key) ||
    Buffer.from(key, 'base64').length !== 32
  ) {
    throw new Error('OTP_HMAC_SECRET must be a base64 32-byte key');
  }
  let testPhone: string | null = null;
  let enrollmentPhone: string | null = null;
  if (!useSms) {
    if (env.NODE_ENV !== 'development' && env.NODE_ENV !== 'test')
      throw new Error('USE_SMS=false requires NODE_ENV=development or test');
    if (env.VERCEL_ENV === 'production')
      throw new Error('USE_SMS=false is disabled on production deployments');
    if (
      typeof env.LOCAL_TEST_OTP !== 'string' ||
      !/^\d{6}$/.test(env.LOCAL_TEST_OTP)
    )
      throw new Error('LOCAL_TEST_OTP must contain exactly six digits');
    testPhone = normalizePhone(
      env.LOCAL_CUSTOMER_PHONE ?? DEFAULT_LOCAL_CUSTOMER_PHONE,
    );
    if (!testPhone)
      throw new Error('LOCAL_CUSTOMER_PHONE must be a Nepal mobile number');
    enrollmentPhone = normalizePhone(
      env.LOCAL_ENROLLMENT_PHONE ?? '9800000002',
    );
    if (!enrollmentPhone)
      throw new Error('LOCAL_ENROLLMENT_PHONE must be a Nepal mobile number');
  }
  const token = String(env.SPARROW_TOKEN ?? '').trim();
  const sender = String(env.SPARROW_FROM ?? '').trim();
  const endpoint = String(env.SPARROW_URL ?? '').trim();
  const config = {
    USE_SMS: useSms,
    LOCAL_TEST_OTP: useSms ? null : env.LOCAL_TEST_OTP,
    LOCAL_CUSTOMER_PHONE: testPhone,
    LOCAL_ENROLLMENT_PHONE: enrollmentPhone,
    OTP_HMAC_SECRET: key,
  };
  if (!useSms && !token) return config;
  if (!token) throw new Error('SPARROW_TOKEN is required');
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
  return {
    ...config,
    SPARROW_TOKEN: token,
    SPARROW_FROM: sender,
    SPARROW_URL: endpoint,
  };
}
