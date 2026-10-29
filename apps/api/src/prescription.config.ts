import { validateOtpEnvironment } from './otp.config.js';

const models = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-3.8-flash',
];
export function validateEnvironment(env: Record<string, unknown>) {
  const enabled = env.PRESCRIPTION_ENABLED === 'true';
  if (enabled) {
    if (!env.GEMINI_API_KEY) throw new Error('GEMINI_API_KEY is required');
    const auditKey = String(env.PRESCRIPTION_AUDIT_KEY ?? '');
    if (
      !/^[A-Za-z0-9+/]{43}=$/.test(auditKey) ||
      Buffer.from(auditKey, 'base64').length !== 32
    )
      throw new Error('PRESCRIPTION_AUDIT_KEY must be a base64 32-byte key');
    if (!models.includes(String(env.GEMINI_PRESCRIPTION_MODEL ?? models[0])))
      throw new Error('Unsupported prescription model');
    if (
      !['synthetic', 'paid-pilot'].includes(
        String(env.PRESCRIPTION_MODE ?? 'synthetic'),
      )
    )
      throw new Error('Invalid prescription mode');
    if (
      env.PRESCRIPTION_MODE === 'paid-pilot' &&
      env.PRESCRIPTION_PATIENT_PILOT_APPROVED !== 'true'
    )
      throw new Error(
        'Patient pilot requires paid project and local counsel approval',
      );
  }
  const positive = (name: string, fallback: number) => {
    const value = Number(env[name] ?? fallback);
    if (!Number.isInteger(value) || value < 1)
      throw new Error(`Invalid ${name}`);
    return value;
  };
  return {
    ...env,
    ...validateOtpEnvironment(env),
    PRESCRIPTION_ENABLED: enabled,
    GEMINI_PRESCRIPTION_MODEL: env.GEMINI_PRESCRIPTION_MODEL ?? models[0],
    PRESCRIPTION_MODE: env.PRESCRIPTION_MODE ?? 'synthetic',
    PRESCRIPTION_MODEL_TIMEOUT_MS: positive(
      'PRESCRIPTION_MODEL_TIMEOUT_MS',
      10_000,
    ),
    PRESCRIPTION_MEMBER_MODEL_TIMEOUT_MS: positive(
      'PRESCRIPTION_MEMBER_MODEL_TIMEOUT_MS',
      20_000,
    ),
    PRESCRIPTION_DAILY_LIMIT: positive('PRESCRIPTION_DAILY_LIMIT', 450),
    PRESCRIPTION_RPM_LIMIT: positive('PRESCRIPTION_RPM_LIMIT', 10),
  };
}
