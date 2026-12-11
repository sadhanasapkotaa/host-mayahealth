import { Controller, Get, Module, UseGuards } from '@nestjs/common';
import { PartnerAuthGuard } from './auth/guards/partner-auth.guard.js';
import { ScopesGuard } from './auth/guards/scopes.guard.js';
import { MidasModule, RequireScopes } from './midas.module.js';

@Controller('midas/v1/_test')
@UseGuards(PartnerAuthGuard, ScopesGuard)
class LocalGuardProbeController {
  @Get('protected')
  @RequireScopes('points:read')
  read() {
    return { ok: true };
  }

  @Get('needs-reverse-scope')
  @RequireScopes('points:reverse')
  reverseScope() {
    return { ok: true };
  }
}

@Module({ imports: [MidasModule], controllers: [LocalGuardProbeController] })
export class LocalGuardProbeModule {}

export function enableLocalGuardProbes(env: NodeJS.ProcessEnv) {
  const endpoint = env.MIDAS_TOKEN_ENDPOINT_URL;
  return (
    env.NODE_ENV === 'development' &&
    !env.VERCEL_ENV &&
    !!endpoint &&
    URL.canParse(endpoint) &&
    ['localhost', '127.0.0.1', '[::1]'].includes(new URL(endpoint).hostname)
  );
}
