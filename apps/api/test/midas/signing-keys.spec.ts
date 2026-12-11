import { expect, it } from '@jest/globals';
import { SigningKeysService } from '../../src/modules/midas/auth/signing-keys.service.js';
import { rsa, testConfig } from './fake-partner.js';

const pair = rsa();
it.each([
  ['MIDAS_JWT_ISSUER', ''],
  ['MIDAS_JWT_AUDIENCE', 'members'],
  ['MIDAS_TOKEN_ENDPOINT_URL', 'http://partner.example/token'],
  ['MIDAS_SIGNING_KEY_PRIVATE', rsa(2048).privatePem],
  ['MIDAS_SIGNING_KEY_ID', 'absent'],
  ['MIDAS_VERIFY_KEYS', '{}'],
  [
    'MIDAS_VERIFY_KEYS',
    JSON.stringify([{ kid: 'current', publicKeyPem: rsa().publicPem }]),
  ],
  ['MIDAS_ACCESS_TOKEN_TTL_SECONDS', '0'],
  ['MIDAS_ASSERTION_MAX_LIFETIME_SECONDS', '-1'],
  ['MIDAS_CLOCK_TOLERANCE_SECONDS', 'oops'],
  ['JWT_ACCESS_SECRET', pair.publicPem],
])('fails startup for invalid %s', async (name, value) => {
  const config = testConfig(pair);
  config.set(name, value);
  await expect(new SigningKeysService(config).onModuleInit()).rejects.toThrow();
});
