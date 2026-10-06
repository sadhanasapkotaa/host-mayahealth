import type { INestApplication } from '@nestjs/common';
import { ValidationPipe } from '@nestjs/common';

const allowedOrigins = new Set([
  'http://localhost:3000',
  'http://localhost:8081',
  'http://localhost:8082',
  'http://10.75.75.95:8081',
  'http://192.168.18.4:8081',
  'http://192.168.18.4:8082',
  'https://web-nine-flame-26.vercel.app',
  'https://web-8qauvbygq-kapil-dev-sapkotas-projects.vercel.app',
  'https://web-git-main-kapil-dev-sapkotas-projects.vercel.app',
]);

export function configureApp(app: INestApplication) {
  const configuredOrigins = new Set([
    ...allowedOrigins,
    ...(process.env.CORS_ORIGINS ?? '')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
  ]);

  app.enableCors({
    origin: (origin: string, callback: (arg0: Error | null, arg1: boolean | undefined) => void) => {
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
