import { Logger, type INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import express, {
  type Request,
  type Response,
  type NextFunction,
} from 'express';
import { randomUUID, createHash } from 'node:crypto';
import { SigningKeysService } from './signing-keys.service.js';
import { MidasRateLimit, TokenLimits } from './token-limits.js';
import type { MidasRequest, TokenAudit } from './token-audit.js';

function logId(value: unknown) {
  if (typeof value !== 'string') return null;
  return /^[A-Za-z0-9_:-]{1,128}$/.test(value)
    ? value
    : createHash('sha256').update(value).digest('hex');
}

// Env vars are always strings, but Express needs a number to count hops.
// "1"                   -> 1 (trust one proxy hop)
// "10.0.0.1, 10.0.0.2"  -> ['10.0.0.1', '10.0.0.2'] (trust these addresses)
// missing or empty      -> [] (trust nothing)
function parseTrustProxy(raw: string | undefined): number | string[] {
  const value = raw?.trim() ?? '';
  if (/^\d+$/.test(value)) return Number(value);
  return value
    .split(',')
    .map((ip) => ip.trim())
    .filter(Boolean);
}

export function configureMidasHttp(app: INestApplication) {
  const router = express();
  const logger = new Logger('MidasToken');
  const settings = app.get(SigningKeysService);
  const limits = app.get(TokenLimits);
  const proxies = app.get(ConfigService).get<string>('MIDAS_TRUSTED_PROXIES');

  router.set('trust proxy', parseTrustProxy(proxies));

  router.use((req, res, next) => {
    const token =
      req.method === 'POST' && /^\/v1\/auth\/token\/?$/i.test(req.path);
    if (token) {
      const audit: TokenAudit = { reason: 'INVALID_REQUEST' };
      (req as MidasRequest).midasAudit = audit;
      const requestId = logId(req.get('x-request-id')) ?? randomUUID();
      const ip = req.ip;
      res.set({
        'Cache-Control': 'no-store',
        Pragma: 'no-cache',
        'X-Request-Id': requestId,
      });
      res.on('finish', () =>
        logger.log({
          requestId,
          ip,
          status: res.statusCode,
          reason: audit.reason,
          clientId: logId(audit.clientId),
          kid: logId(audit.kid),
          jti: logId(audit.jti),
        }),
      );
    }
    if (!settings.allowHttp && !req.secure) {
      if (token) (req as MidasRequest).midasAudit.reason = 'HTTPS_REQUIRED';
      res.status(400).json({ error: 'invalid_request' });
      return;
    }
    next();
  });

  router.post(
    '/v1/auth/token',
    async (req, res, next) => {
      try {
        await limits.check('ip', req.ip ?? 'unknown');
      } catch (error) {
        if (error instanceof MidasRateLimit) {
          (req as MidasRequest).midasAudit.reason = 'RATE_LIMITED';
          res
            .set('Retry-After', String(error.retryAfter))
            .status(429)
            .json({ error: 'rate_limited' });
        } else {
          (req as MidasRequest).midasAudit.reason = 'LIMIT_STORE_UNAVAILABLE';
          res.status(503).json({ error: 'temporarily_unavailable' });
        }
        return;
      }
      if (
        !req.is(['application/json', 'application/x-www-form-urlencoded']) ||
        Number(req.get('content-length')) > 16384 ||
        (req.body !== undefined &&
          Buffer.byteLength(JSON.stringify(req.body)) > 16384)
      ) {
        res.status(400).json({ error: 'invalid_request' });
        return;
      }
      next();
    },
    express.json({ limit: '16kb' }),
    express.urlencoded({ limit: '16kb', extended: false }),
  );

  router.use(
    (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
      res.status(400).json({ error: 'invalid_request' });
    },
  );

  app.use('/midas', router);
}