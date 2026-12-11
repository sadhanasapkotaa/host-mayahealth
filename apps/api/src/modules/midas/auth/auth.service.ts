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

class InvalidAssertion extends Error {}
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
        throw new InvalidAssertion('ASSERTION_TYPE');
      const token = dto.client_assertion;
      const { kid } = decodeProtectedHeader(token);
      const { iss } = decodeJwt(token);
      if (typeof iss !== 'string' || !iss)
        throw new InvalidAssertion('ISSUER_MISSING');
      audit.clientId = iss;
      audit.kid = kid;
      await this.limits.check('issuer', iss);
      if (dto.client_id !== undefined && dto.client_id !== iss)
        throw new InvalidAssertion('CLIENT_ID_MISMATCH');
      const partner = await this.partners.byClientId(iss);
      if (!partner || partner.status !== 'active')
        throw new InvalidAssertion('PARTNER_INACTIVE_OR_UNKNOWN');
      const key = partner.keys.find(
        (entry) => entry.kid === kid && entry.status === 'active',
      );
      if (!key) throw new InvalidAssertion('KEY_NOT_FOUND');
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
        throw new InvalidAssertion('BAD_JTI');
      audit.jti = jti;
      if (
        (protectedHeader.typ !== undefined && protectedHeader.typ !== 'JWT') ||
        sub !== iss ||
        typeof iat !== 'number' ||
        typeof exp !== 'number' ||
        !Number.isFinite(iat) ||
        !Number.isFinite(exp) ||
        iat > now + this.keys.tolerance ||
        exp <= iat ||
        exp - iat > this.keys.maxLifetime
      )
        throw new InvalidAssertion('BAD_CLAIMS');
      await this.used.create({
        _id: iss + ':' + jti,
        expiresAt: new Date((exp + this.keys.tolerance) * 1000),
      });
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
      if (error instanceof InvalidAssertion) audit.reason = error.message;
      else if (error instanceof errors.JWTExpired) audit.reason = 'EXPIRED';
      else if (error instanceof errors.JWSSignatureVerificationFailed)
        audit.reason = 'BAD_SIGNATURE';
      else if (
        error &&
        typeof error === 'object' &&
        'code' in error &&
        error.code === 11000
      )
        audit.reason = 'REPLAY';
      else
        audit.reason =
          error instanceof errors.JOSEError
            ? error.code
            : 'VERIFICATION_FAILED';
      throw new HttpException({ error: 'invalid_client' }, 401);
    }
  }
}
