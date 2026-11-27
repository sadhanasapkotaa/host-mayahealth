import { Injectable } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
// import { devAuthBypass } from './dev-auth-bypass.js'; // DEV-AUTH-BYPASS: uncomment to skip auth

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  canActivate(context: ExecutionContext) {
    return super.canActivate(context); // DEV-AUTH-BYPASS: comment out to skip auth
    // return devAuthBypass(context); // DEV-AUTH-BYPASS: uncomment to skip auth
  }
}
