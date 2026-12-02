import { describe, expect, it } from '@jest/globals';
import { validateOtpEnvironment } from './otp.config.js';

const env = {
  OTP_HMAC_SECRET: Buffer.alloc(32, 1).toString('base64'),
  SPARROW_TOKEN: 'test-token',
  SPARROW_FROM: 'test',
  SPARROW_URL: 'https://example.test/sms',
};

describe('USE_SMS', () => {
  it.each([undefined, 'true'])('requires SMS for %s', (value) => {
    expect(validateOtpEnvironment({ ...env, USE_SMS: value }).USE_SMS).toBe(
      true,
    );
    expect(() =>
      validateOtpEnvironment({ ...env, USE_SMS: value, SPARROW_TOKEN: '' }),
    ).toThrow('SPARROW_TOKEN');
  });
  it.each(['', 'tryr', 'FALSE', '0', ' false ', false])(
    'rejects %p',
    (value) => {
      expect(() => validateOtpEnvironment({ ...env, USE_SMS: value })).toThrow(
        'USE_SMS',
      );
    },
  );
  it.each(['production', 'staging', undefined])(
    'rejects false in %s',
    (nodeEnv) => {
      expect(() =>
        validateOtpEnvironment({ ...env, USE_SMS: 'false', NODE_ENV: nodeEnv }),
      ).toThrow('USE_SMS=false');
    },
  );
  it.each(['development', 'test'])(
    'allows the fixture without SMS credentials in %s',
    (nodeEnv) => {
      const config = validateOtpEnvironment({
        OTP_HMAC_SECRET: env.OTP_HMAC_SECRET,
        USE_SMS: 'false',
        LOCAL_TEST_OTP: '012345',
        NODE_ENV: nodeEnv,
      });
      expect(config.USE_SMS).toBe(false);
      expect(config.LOCAL_CUSTOMER_PHONE).toBe('9800000001');
    },
  );
  it.each([undefined, '', '12345', 'abcdef', 123456])(
    'requires a six-digit fixture code, rejecting %p',
    (value) => {
      expect(() =>
        validateOtpEnvironment({
          ...env,
          USE_SMS: 'false',
          NODE_ENV: 'development',
          LOCAL_TEST_OTP: value,
        }),
      ).toThrow('LOCAL_TEST_OTP');
    },
  );
  it('rejects fixture mode on a production deployment', () => {
    expect(() =>
      validateOtpEnvironment({
        ...env,
        USE_SMS: 'false',
        NODE_ENV: 'development',
        VERCEL_ENV: 'production',
      }),
    ).toThrow('USE_SMS=false');
  });
});
