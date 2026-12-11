import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { MidasRequest } from '../token-audit.js';
export const CurrentPartner = createParamDecorator(
  (_data: unknown, context: ExecutionContext) =>
    context.switchToHttp().getRequest<MidasRequest>().midasPartner,
);
