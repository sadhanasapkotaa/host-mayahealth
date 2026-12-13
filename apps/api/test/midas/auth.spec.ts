import {
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';
import { Reflector } from '@nestjs/core';
import type { ExecutionContext } from '@nestjs/common';
import { SignJWT, UnsecuredJWT, type JWTPayload } from 'jose';
import { AuthService } from '../../src/modules/midas/auth/auth.service.js';
import { SigningKeysService } from '../../src/modules/midas/auth/signing-keys.service.js';
import { PartnerAuthGuard } from '../../src/modules/midas/auth/guards/partner-auth.guard.js';
import { ScopesGuard } from '../../src/modules/midas/auth/guards/scopes.guard.js';
import { fakePartner, rsa, testConfig, tokenBody } from './fake-partner.js';
import type { TokenAudit } from '../../src/modules/midas/auth/token-audit.js';

const clientId = 'midas_AAAAAAAAAAAAAAAAAAAA',
  id = 'abcdefabcdefabcdefabcdef';
const partnerKey = await fakePartner(),
  other = await fakePartner(),
  current = rsa(),
  previous = rsa();
const keys = new SigningKeysService(testConfig(current, previous));
const partner = {
  _id: id,
  clientId,
  keys: [
    {
      kid: partnerKey.kid,
      status: 'active',
      publicKeyPem: partnerKey.publicPem,
    },
  ],
  status: 'active',
  tokenVersion: 1,
  scopes: ['points:read'],
};
const partners = {
  byClientId: async (iss: string) => (iss === clientId ? partner : null),
  byId: async () => partner,
};
const used = { create: jest.fn(async (_doc: unknown) => {}) };
const service = new AuthService(
  partners as never,
  keys,
  used as never,
  { check: async () => {} } as never,
);
const guard = new PartnerAuthGuard(keys, partners as never);
let audit: TokenAudit;
beforeAll(async () => {
  await keys.onModuleInit();
});
beforeEach(() => {
  audit = { reason: '' };
  partner.status = 'active';
  partner.tokenVersion = 1;
  partner.keys[0].status = 'active';
  used.create.mockClear();
});
const exchange = (token: string, fields = {}) =>
  service.exchange({ ...tokenBody(token), ...fields }, audit);
describe('client authentication', () => {
  it.each<[string, JWTPayload, string]>([
    ['unknown issuer', { iss: 'unknown' }, 'registered client'],
    ['wrong subject', { sub: 'other' }, 'sub claim must match'],
    ['wrong audience', { aud: 'other' }, 'aud claim must include'],
    ['missing iat', { iat: undefined }, 'iat claim is required'],
    ['missing exp', { exp: undefined }, 'exp claim is required'],
    ['missing jti', { jti: undefined }, 'jti claim is required'],
    ['short jti', { jti: 'short' }, '16 to 128'],
    ['expired', { iat: 1, exp: 60 }, 'expired'],
    ['future iat', { iat: Date.now() / 1000 + 30 }, 'iat claim exceeds'],
    ['long lifetime', { exp: Date.now() / 1000 + 65 }, '60 seconds'],
    ['future nbf', { nbf: Date.now() / 1000 + 120 }, 'nbf claim'],
  ])('rejects %s', async (_, claims, description) => {
    await expect(
      exchange(await partnerKey.assertion(clientId, claims)),
    ).rejects.toMatchObject({
      status: 401,
      response: {
        error: 'invalid_client',
        error_description: expect.stringContaining(description),
      },
    });
    expect(used.create).not.toHaveBeenCalled();
  });
  it('rejects untrusted algorithms, keys, types and mismatched client_id', async () => {
    const tokens = [
      new UnsecuredJWT({ iss: clientId }).encode(),
      await new SignJWT({ iss: clientId })
        .setProtectedHeader({ alg: 'HS256', kid: partnerKey.kid })
        .sign(new Uint8Array(32)),
      await other.assertion(clientId, {}, { kid: partnerKey.kid }),
      await other.assertion(clientId),
      await partnerKey.assertion(clientId, {}, { typ: 'at+jwt' }),
    ];
    for (const token of tokens)
      await expect(exchange(token)).rejects.toMatchObject({ status: 401 });
    await expect(
      exchange(await partnerKey.assertion(clientId), { client_id: 'other' }),
    ).rejects.toMatchObject({ status: 401 });
  });
  it.each(['revoked', 'suspended'])('rejects %s partners', async (status) => {
    partner.status = status;
    await expect(
      exchange(await partnerKey.assertion(clientId)),
    ).rejects.toMatchObject({ status: 401 });
  });
  it('rejects revoked keys', async () => {
    partner.keys[0].status = 'revoked';
    await expect(
      exchange(await partnerKey.assertion(clientId)),
    ).rejects.toMatchObject({ status: 401 });
  });
  it('fails closed on storage errors', async () => {
    used.create.mockRejectedValueOnce(new Error());
    await expect(
      exchange(await partnerKey.assertion(clientId)),
    ).rejects.toMatchObject({ status: 401 });
  });
});

function context(authorization?: string, scopes?: string[]) {
  const req = { headers: { authorization }, midasPartner: { scopes } };
  const set = jest.fn();
  return {
    req,
    set,
    ctx: {
      switchToHttp: () => ({
        getRequest: () => req,
        getResponse: () => ({ set }),
      }),
      getClass: () => Object,
      getHandler: () => Function,
    } as unknown as ExecutionContext,
  };
}
async function access(claims: JWTPayload = {}, key = current, kid = 'current') {
  return new SignJWT({
    iss: keys.issuer,
    aud: keys.audience,
    sub: id,
    client_id: clientId,
    token_version: 1,
    exp: Date.now() / 1000 + 120,
    scope: 'points:read',
    ...claims,
  })
    .setProtectedHeader({ alg: 'RS256', typ: 'at+jwt', kid })
    .sign(key.privateKey);
}
describe('Midas route guards', () => {
  it('accepts issued tokens and the previous signing key', async () => {
    const issued = await exchange(await partnerKey.assertion(clientId));
    for (const token of [
      issued.access_token,
      await access({}, previous, 'previous'),
    ]) {
      const { ctx, req } = context('Bearer ' + token);
      expect(await guard.canActivate(ctx)).toBe(true);
      expect(req.midasPartner).toEqual({
        id,
        clientId,
        scopes: ['points:read'],
      });
    }
  });
  it('rejects invalid credentials with the Bearer challenge', async () => {
    for (const header of [
      undefined,
      'Basic something',
      ...(await Promise.all(
        [
          access({ exp: 1 }),
          access({ iss: 'other' }),
          access({ aud: 'other' }),
          access({}, previous),
          access({}, current, 'unknown'),
          access({ token_version: 0 }),
        ].map(async (token) => 'Bearer ' + (await token)),
      )),
    ]) {
      const { ctx, set } = context(header);
      await expect(guard.canActivate(ctx)).rejects.toMatchObject({
        status: 401,
      });
      expect(set).toHaveBeenCalledWith(
        'WWW-Authenticate',
        'Bearer error="invalid_token"',
      );
    }
    partner.status = 'suspended';
    await expect(
      guard.canActivate(context('Bearer ' + (await access())).ctx),
    ).rejects.toMatchObject({ status: 401 });
  });
  it.each([undefined, ['points:earn']])(
    'denies missing metadata or grants',
    (scopes) => {
      const reflector = new Reflector();
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(scopes);
      const { ctx, set } = context(undefined, ['points:read']);
      expect(() => new ScopesGuard(reflector).canActivate(ctx)).toThrow();
      expect(set).toHaveBeenCalledWith(
        'WWW-Authenticate',
        'Bearer error="insufficient_scope"',
      );
    },
  );
});
