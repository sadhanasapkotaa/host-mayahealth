import { generateKeyPairSync, randomUUID } from 'node:crypto';
import {
  calculateJwkThumbprint,
  SignJWT,
  type JWTPayload,
  type JWTHeaderParameters,
} from 'jose';
import { ConfigService } from '@nestjs/config';
export const endpoint = 'http://localhost/midas/v1/auth/token';
export function rsa(bits = 3072) {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', {
    modulusLength: bits,
  });
  return {
    privateKey,
    publicKey,
    privatePem: privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
    publicPem: publicKey.export({ type: 'spki', format: 'pem' }).toString(),
  };
}
export async function fakePartner() {
  const keys = rsa(2048);
  const kid = await calculateJwkThumbprint(
    keys.publicKey.export({ format: 'jwk' }),
  );
  async function assertion(
    clientId: string,
    claims: JWTPayload = {},
    header: Partial<JWTHeaderParameters> = {},
  ) {
    const now = Math.floor(Date.now() / 1000);
    return new SignJWT({
      iss: clientId,
      sub: clientId,
      aud: endpoint,
      iat: now,
      exp: now + 60,
      jti: randomUUID(),
      ...claims,
    })
      .setProtectedHeader({ alg: 'RS256', kid, typ: 'JWT', ...header })
      .sign(keys.privateKey);
  }
  return { ...keys, kid, assertion };
}
export function testConfig(
  current: ReturnType<typeof rsa>,
  previous = current,
) {
  return new ConfigService({
    NODE_ENV: 'test',
    MIDAS_JWT_ISSUER: 'http://localhost',
    MIDAS_JWT_AUDIENCE: 'midas-api',
    MIDAS_TOKEN_ENDPOINT_URL: endpoint,
    MIDAS_SIGNING_KEY_ID: 'current',
    MIDAS_SIGNING_KEY_PRIVATE: current.privatePem.replaceAll('\n', '\\n'),
    MIDAS_VERIFY_KEYS: JSON.stringify([
      { kid: 'current', publicKeyPem: current.publicPem },
      { kid: 'previous', publicKeyPem: previous.publicPem },
    ]),
    MIDAS_ACCESS_TOKEN_TTL_SECONDS: 900,
    MIDAS_ASSERTION_MAX_LIFETIME_SECONDS: 60,
    MIDAS_CLOCK_TOLERANCE_SECONDS: 5,
  });
}
export const tokenBody = (assertion: string) => ({
  grant_type: 'client_credentials',
  client_assertion_type:
    'urn:ietf:params:oauth:client-assertion-type:jwt-bearer',
  client_assertion: assertion,
});
