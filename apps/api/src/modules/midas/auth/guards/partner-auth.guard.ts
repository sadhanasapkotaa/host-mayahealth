import {
  Injectable,
  HttpException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { decodeProtectedHeader, jwtVerify } from 'jose';
import type { Response } from 'express';
import { PartnersService } from '../../partners/partners.service.js';
import { SigningKeysService } from '../signing-keys.service.js';
import type { MidasRequest } from '../token-audit.js';
@Injectable()
export class PartnerAuthGuard implements CanActivate {
  constructor(
    private readonly keys: SigningKeysService,
    private readonly partners: PartnersService,
  ) {}
  async canActivate(context: ExecutionContext) {
    const http = context.switchToHttp();
    const req = http.getRequest<MidasRequest>();
    try {
      const token = /^Bearer ([^\s]+)$/i.exec(
        req.headers.authorization ?? '',
      )?.[1];
      if (!token) throw new Error();
      const { kid } = decodeProtectedHeader(token);
      const key = kid && this.keys.verificationKeys.get(kid);
      if (!key) throw new Error();
      const { payload } = await jwtVerify(token, key, {
        algorithms: ['RS256'],
        issuer: this.keys.issuer,
        audience: this.keys.audience,
        typ: 'at+jwt',
        clockTolerance: this.keys.tolerance,
        requiredClaims: ['sub', 'client_id', 'token_version', 'exp', 'scope'],
      });
      if (
        typeof payload.sub !== 'string' ||
        !/^[a-f\d]{24}$/i.test(payload.sub) ||
        typeof payload.scope !== 'string'
      )
        throw new Error();
      const partner = await this.partners.byId(payload.sub);
      if (
        !partner ||
        partner.status !== 'active' ||
        partner.clientId !== payload.client_id ||
        partner.tokenVersion !== payload.token_version
      )
        throw new Error();
      req.midasPartner = {
        id: payload.sub,
        clientId: partner.clientId,
        scopes: payload.scope.split(' ').filter(Boolean),
      };
      return true;
    } catch {
      http
        .getResponse<Response>()
        .set('WWW-Authenticate', 'Bearer error="invalid_token"');
      throw new HttpException({ error: 'invalid_token' }, 401);
    }
  }
}
