import type { INestApplication } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { ValidationPipe } from '@nestjs/common';

export function configureApp(app: INestApplication) {
  // Personalized API responses and session tokens must not survive an account
  // switch in browser/proxy caches. Query caches remain scoped by account.
  app.use((req: Request, res: Response, next: NextFunction) => {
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
