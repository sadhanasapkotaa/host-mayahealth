import { Injectable } from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';

import { JwtAuthGuard } from './jwt-auth.guard.js';
import { StaffJwtGuard } from '../../staff/staff-jwt.guard.js';

/**
 * Accepts either a member token (`JWT_SECRET`, issued by `/auth/login`)
 * or a staff token (`JWT_ACCESS_SECRET`, issued by `/staff-auth/login`).
 *
 * Needed for routes that both the member web app and the pharmacist app
 * call — most notably `POST /health/medications/ocr`.
 *
 * `AuthGuard#canActivate` rejects with `UnauthorizedException` instead of
 * resolving to `false` when authentication fails, so the member attempt has
 * to be wrapped in a try/catch before falling through to the staff attempt.
 * If both fail, the staff guard's `UnauthorizedException` propagates.
 */
@Injectable()
export class MemberOrStaffAuthGuard implements CanActivate {
  private readonly memberGuard = new JwtAuthGuard();
  private readonly staffGuard = new StaffJwtGuard();

  async canActivate(context: ExecutionContext): Promise<boolean> {
    try {
      if (await this.memberGuard.canActivate(context)) {
        return true;
      }
    } catch {
      // Not a valid member token (or the session was revoked) — try staff.
    }

    // `CanActivate#canActivate` is typed as possibly returning an
    // Observable; the passport mixin always resolves to a boolean.
    return Boolean(await this.staffGuard.canActivate(context));
  }
}
