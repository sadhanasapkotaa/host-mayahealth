import {
  Injectable,
  HttpException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Response } from 'express';
import { REQUIRED_SCOPES } from '../decorators/require-scopes.decorator.js';
import type { MidasRequest } from '../token-audit.js';
@Injectable()
export class ScopesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}
  canActivate(context: ExecutionContext) {
    const scopes = this.reflector.getAllAndOverride<string[]>(REQUIRED_SCOPES, [
      context.getHandler(),
      context.getClass(),
    ]);
    const http = context.switchToHttp();
    const partner = http.getRequest<MidasRequest>().midasPartner;
    if (
      !partner ||
      !scopes ||
      !scopes.every((scope) => partner.scopes.includes(scope))
    ) {
      http
        .getResponse<Response>()
        .set('WWW-Authenticate', 'Bearer error="insufficient_scope"');
      throw new HttpException({ error: 'insufficient_scope' }, 403);
    }
    return true;
  }
}
