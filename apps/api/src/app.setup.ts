import type { INestApplication } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { type ArgumentsHost, Catch, HttpException, Logger, ValidationPipe } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';

@Catch(HttpException)
class HttpErrorContext extends BaseExceptionFilter {
  override catch(error: HttpException, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    // Exception messages may include input. Keep the type and throwing frame.
    const frame = error.stack?.split('\n')[error.message.split('\n').length];
    res.locals.httpError = frame?.trimStart().startsWith('at ')
      ? `${error.name} ${frame.trim()}`
      : error.name;
    super.catch(error, host);
  }
}

export function configureApp(app: INestApplication) {
  const logger = new Logger('HTTP');
  app.useGlobalFilters(new HttpErrorContext(app.getHttpAdapter()));
  app.use((req: Request, res: Response, next: NextFunction) => {
    const report = () => {
      res.off('close', report);
      res.off('finish', report);
      if (res.writableFinished && res.statusCode < 400) return;
      // Express route templates omit member IDs and query parameters.
      const route = req.route?.path ?? '(unmatched route)';
      const outcome = res.writableFinished ? res.statusCode : 'connection closed early';
      const detail = res.locals.httpError ? ` (${res.locals.httpError})` : '';
      logger.error(`${req.method} ${route} - ${outcome}${detail}`);
    };
    res.once('finish', report);
    res.once('close', report);
    // Personalized responses must not survive an account switch in a cache.
    if (
      req.headers.authorization ||
      /^\/(auth|staff-auth)(\/|$)/.test(req.path)
    ) {
      res.setHeader('Cache-Control', 'private, no-store');
    }
    next();
  });
  const configuredOrigins = new Set([
    ...(process.env.CORS_ORIGINS ?? '')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
  ]);

  app.enableCors({
    origin: (
      origin: string,
      callback: (arg0: Error | null, arg1: boolean | undefined) => void,
    ) => {
      if (!origin || configuredOrigins.has(origin)) {
        callback(null, true);
      } else {
        callback(new Error(`Origin not allowed: ${origin}`), false);
      }
    },
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
}
