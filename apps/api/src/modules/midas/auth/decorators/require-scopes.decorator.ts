import { SetMetadata } from '@nestjs/common';
import type { MidasScope } from '../scopes.js';
export const REQUIRED_SCOPES = Symbol('Midas required scopes');
export const RequireScopes = (...scopes: MidasScope[]) =>
  SetMetadata(REQUIRED_SCOPES, scopes);
