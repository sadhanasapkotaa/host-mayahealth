import { UnauthorizedException } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import { Types } from 'mongoose';

/**
 * LOCAL DEVELOPMENT ONLY. Not wired in by default.
 *
 * Lets member endpoints run without a login by treating every request as the
 * member whose id is in DEV_AUTH_MEMBER_ID (apps/api/.env). Requests still hit
 * the real controllers, services and database; only the token check is
 * skipped.
 *
 * Turn on/off by swapping the lines marked DEV-AUTH-BYPASS in
 * jwt-auth.guard.ts (search the repo for DEV-AUTH-BYPASS).
 */
export function devAuthBypass(context: ExecutionContext): boolean {
  if (process.env.NODE_ENV === 'production') {
    throw new UnauthorizedException('Dev auth bypass is disabled in production');
  }
  const memberId = process.env.DEV_AUTH_MEMBER_ID?.trim();
  if (!memberId || !Types.ObjectId.isValid(memberId)) {
    throw new UnauthorizedException(
      'Dev auth bypass needs DEV_AUTH_MEMBER_ID (a member _id) in apps/api/.env',
    );
  }
  const request = context.switchToHttp().getRequest<{ user?: unknown }>();
  // Same shape JwtStrategy.validate() returns for a real member token.
  request.user = { memberId, mayaId: '', sessionId: 'dev-auth-bypass' };
  return true;
}
