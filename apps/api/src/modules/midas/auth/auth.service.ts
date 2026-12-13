import { HttpException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  decodeJwt,
  decodeProtectedHeader,
  errors,
  importSPKI,
  jwtVerify,
  SignJWT,
} from 'jose';
import { randomUUID } from 'node:crypto';
import { PartnersService } from '../partners/partners.service.js';
import { SigningKeysService } from './signing-keys.service.js';
import { TokenRequestDto } from './dto/token-request.dto.js';
import {
  ASSERTION_MODEL,
  type UsedAssertion,
} from './used-assertions.schema.js';
import { TokenLimits } from './token-limits.js';
import type { TokenAudit } from './token-audit.js';

class InvalidAssertion extends Error {
  constructor(
    readonly reason: string,
    description: string,
  ) {
    super(description);
  }
}

function decodeAssertion(token: string) {
  try {
    return { header: decodeProtectedHeader(token), payload: decodeJwt(token) };
  } catch {
    throw new InvalidAssertion(
      'MALFORMED_JWT',
      'client_assertion must be a compact JWT with a valid header and payload.',
    );
  }
}

function assertionFailure(error: unknown) {
  if (error instanceof InvalidAssertion) return error;
  if (error instanceof errors.JWTExpired)
    return new InvalidAssertion('EXPIRED', 'The client assertion has expired.');
  if (error instanceof errors.JWTClaimValidationFailed) {
    let description = `The ${error.claim} claim is invalid.`;
    if (error.reason === 'missing')
      description = `The ${error.claim} claim is required.`;
    else if (error.reason === 'invalid')
      description = `The ${error.claim} claim must be a numeric timestamp.`;
    else if (error.claim === 'aud')
      description = 'The aud claim must include the token endpoint URL.';
    else if (error.claim === 'nbf')
      description =
        'The assertion is not yet valid according to its nbf claim.';
    return new InvalidAssertion(error.code, description);
  }
  if (error instanceof errors.JWSSignatureVerificationFailed)
    return new InvalidAssertion(
      'BAD_SIGNATURE',
      'The assertion signature does not match the selected key.',
    );
  if (error instanceof errors.JOSENotSupported)
    return new InvalidAssertion(
      error.code,
      'The assertion uses an unsupported JOSE header parameter.',
    );
  if (error instanceof errors.JWSInvalid || error instanceof errors.JWTInvalid)
    return new InvalidAssertion(
      error.code,
      'The client assertion is not a valid signed JWT.',
    );
  return new InvalidAssertion(
    'VERIFICATION_FAILED',
    'The server could not complete the client token exchange.',
  );
}

@Injectable()
export class AuthService {
  constructor(
    private readonly partners: PartnersService,
    private readonly keys: SigningKeysService,
    @InjectModel(ASSERTION_MODEL) private readonly used: Model<UsedAssertion>,
    private readonly limits: TokenLimits,
  ) {}
  async onModuleInit() {
    await this.used.createIndexes();
  }
  async exchange(dto: TokenRequestDto, audit: TokenAudit) {
    if (dto.grant_type !== 'client_credentials') {
      audit.reason = 'UNSUPPORTED_GRANT_TYPE';
      throw new HttpException({ error: 'unsupported_grant_type' }, 400);
    }
    try {
      if (
        dto.client_assertion_type !==
        'urn:ietf:params:oauth:client-assertion-type:jwt-bearer'
      )
        throw new InvalidAssertion(
          'ASSERTION_TYPE',
          'client_assertion_type must be urn:ietf:params:oauth:client-assertion-type:jwt-bearer.',
        );
      const token = dto.client_assertion;
      const {
        header: { kid, alg },
        payload: { iss },
      } = decodeAssertion(token);
      if (typeof iss !== 'string' || !iss)
        throw new InvalidAssertion(
          'ISSUER_MISSING',
          'The iss claim must be a nonempty client ID.',
        );
      audit.clientId = iss;
      audit.kid = kid;
      await this.limits.check('issuer', iss);
      if (dto.client_id !== undefined && dto.client_id !== iss)
        throw new InvalidAssertion(
          'CLIENT_ID_MISMATCH',
          'client_id must match the iss claim.',
        );
      if (alg !== 'RS256')
        throw new InvalidAssertion(
          'BAD_ALGORITHM',
          'The assertion alg header must be RS256.',
        );
      if (typeof kid !== 'string' || !kid)
        throw new InvalidAssertion(
          'KID_MISSING',
          'The assertion kid header must identify a signing key.',
        );
      const partner = await this.partners.byClientId(iss);
      if (!partner)
        throw new InvalidAssertion(
          'PARTNER_UNKNOWN',
          'The iss claim does not identify a registered client.',
        );
      if (partner.status !== 'active')
        throw new InvalidAssertion(
          'PARTNER_INACTIVE',
          `The client is ${partner.status}.`,
        );
      const key = partner.keys.find((entry) => entry.kid === kid);
      if (!key)
        throw new InvalidAssertion(
          'KEY_NOT_FOUND',
          'The kid header does not identify a registered key for this client.',
        );
      if (key.status !== 'active')
        throw new InvalidAssertion(
          'KEY_REVOKED',
          'The assertion signing key has been revoked.',
        );
      const { payload, protectedHeader } = await jwtVerify(
        token,
        await importSPKI(key.publicKeyPem, 'RS256'),
        {
          algorithms: ['RS256'],
          issuer: partner.clientId,
          audience: this.keys.endpoint,
          clockTolerance: this.keys.tolerance,
          requiredClaims: ['iat', 'exp', 'jti', 'sub'],
        },
      );
      const { iat, exp, jti, sub } = payload;
      const now = Math.floor(Date.now() / 1000);
      if (typeof jti !== 'string' || jti.length < 16 || jti.length > 128)
        throw new InvalidAssertion(
          'BAD_JTI',
          'The jti claim must be a string of 16 to 128 characters.',
        );
      audit.jti = jti;
      if (protectedHeader.typ !== undefined && protectedHeader.typ !== 'JWT')
        throw new InvalidAssertion(
          'BAD_TYP',
          'The typ header must be JWT when provided.',
        );
      if (sub !== iss)
        throw new InvalidAssertion(
          'BAD_SUB',
          'The sub claim must match the iss claim.',
        );
      if (typeof iat !== 'number' || !Number.isFinite(iat))
        throw new InvalidAssertion(
          'BAD_IAT',
          'The iat claim must be a finite numeric timestamp.',
        );
      if (typeof exp !== 'number' || !Number.isFinite(exp))
        throw new InvalidAssertion(
          'BAD_EXP',
          'The exp claim must be a finite numeric timestamp.',
        );
      if (iat > now + this.keys.tolerance)
        throw new InvalidAssertion(
          'FUTURE_IAT',
          'The iat claim exceeds the allowed clock tolerance.',
        );
      if (exp <= iat)
        throw new InvalidAssertion(
          'EXP_BEFORE_IAT',
          'The exp claim must be later than iat.',
        );
      if (exp - iat > this.keys.maxLifetime)
        throw new InvalidAssertion(
          'LIFETIME_EXCEEDED',
          `The assertion lifetime must not exceed ${this.keys.maxLifetime} seconds.`,
        );
      try {
        await this.used.create({
          _id: iss + ':' + jti,
          expiresAt: new Date((exp + this.keys.tolerance) * 1000),
        });
      } catch (error) {
        if (
          error &&
          typeof error === 'object' &&
          'code' in error &&
          error.code === 11000
        )
          throw new InvalidAssertion(
            'REPLAY',
            'This jti has already been used. Sign a new assertion with a fresh jti.',
          );
        throw new InvalidAssertion(
          'VERIFICATION_FAILED',
          'The server could not record the assertion for replay protection.',
        );
      }
      const scope = partner.scopes.join(' ');
      const access_token = await new SignJWT({
        client_id: iss,
        scope,
        token_version: partner.tokenVersion,
      })
        .setProtectedHeader({ alg: 'RS256', typ: 'at+jwt', kid: this.keys.kid })
        .setIssuer(this.keys.issuer)
        .setAudience(this.keys.audience)
        .setSubject(partner._id.toString())
        .setJti(randomUUID())
        .setIssuedAt(now)
        .setExpirationTime(now + this.keys.ttl)
        .sign(this.keys.signingKey);
      audit.reason = 'ISSUED';
      return {
        access_token,
        token_type: 'Bearer',
        expires_in: this.keys.ttl,
        scope,
      };
    } catch (error) {
      if (error instanceof HttpException && error.getStatus() === 429) {
        audit.reason = 'RATE_LIMITED';
        throw error;
      }
      const failure = assertionFailure(error);
      audit.reason = failure.reason;
      throw new HttpException(
        { error: 'invalid_client', error_description: failure.message },
        401,
      );
    }
  }
}
