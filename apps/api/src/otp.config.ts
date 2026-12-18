import { createHash } from 'node:crypto';
import { normalizePhone } from './common/phone.util.js';

export const LOCAL_CUSTOMER_MAYA_ID = 'MAYA-LOCAL-CUSTOMER';
export const DEFAULT_LOCAL_CUSTOMER_PHONE = '9800000001';
export const DEFAULT_LOCAL_ENROLLMENT_PHONE = '9800000002';
export const DEFAULT_LOCAL_PHARMACIST_ID = 'pharmacist01';
export const LOCAL_PHARMACY_ID = 'city-care-01';
export const localOrganizationCustomers = [
  { mayaId: 'MAYA-LOCAL-MANAGER-A', phone: '9800000011', name: 'Local Manager A' },
  { mayaId: 'MAYA-LOCAL-MANAGER-B', phone: '9800000012', name: 'Local Manager B' },
  { mayaId: 'MAYA-LOCAL-SHARED', phone: '9800000013', name: 'Local Shared Member' },
  { mayaId: 'MAYA-LOCAL-OUTSIDER', phone: '9800000014', name: 'Local Independent Member' },
];

export function localCustomerMayaId(phone: string): string {
  const organizationFixture = localOrganizationCustomers.find(user => user.phone === phone);
  if (organizationFixture) return organizationFixture.mayaId;

  const suffix = createHash('sha256').update(phone).digest('hex').slice(0, 16).toUpperCase();
  return `${LOCAL_CUSTOMER_MAYA_ID}-${suffix}`;
}

export function parseLocalPhones(value: unknown, key: string): string[] {
  const error = `${key} must be a Nepal mobile number or a non-empty JSON array of Nepal mobile number strings`;
  let values: unknown = [value];
  if (typeof value === 'string' && value.trimStart().startsWith('[')) {
    try {
      values = JSON.parse(value) as unknown;
    } catch {
      throw new Error(error);
    }
  }
  if (!Array.isArray(values) || values.length === 0) throw new Error(error);

  const phones = new Set<string>();
  for (const entry of values) {
    const phone = normalizePhone(entry);
    if (!phone) throw new Error(error);
    phones.add(phone);
  }
  return [...phones];
}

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
  let customerPhones: string[] = [];
  let enrollmentPhones: string[] = [];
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
    customerPhones = parseLocalPhones(
      env.LOCAL_CUSTOMER_PHONE ?? DEFAULT_LOCAL_CUSTOMER_PHONE,
      'LOCAL_CUSTOMER_PHONE',
    );
    enrollmentPhones = parseLocalPhones(
      env.LOCAL_ENROLLMENT_PHONE ?? DEFAULT_LOCAL_ENROLLMENT_PHONE,
      'LOCAL_ENROLLMENT_PHONE',
    );
  }
  const token = String(env.SPARROW_TOKEN ?? '').trim();
  const sender = String(env.SPARROW_FROM ?? '').trim();
  const endpoint = String(env.SPARROW_URL ?? '').trim();
  const config = {
    USE_SMS: useSms,
    LOCAL_TEST_OTP: useSms ? null : env.LOCAL_TEST_OTP,
    LOCAL_CUSTOMER_PHONE: customerPhones,
    LOCAL_ENROLLMENT_PHONE: enrollmentPhones,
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
