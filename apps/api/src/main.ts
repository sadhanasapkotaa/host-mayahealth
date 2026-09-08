import type { Request, Response } from 'express';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

let appPromise: Promise<ReturnType<typeof createApp>> | undefined;

async function createApp() {
  const app = await NestFactory.create(AppModule);

const allowedOrigins = new Set([
  'http://localhost:3000',
  'http://localhost:8081',
  'http://10.75.75.95:8081',

  'https://web-nine-flame-26.vercel.app',
  'https://web-8qauvbygq-kapil-dev-sapkotas-projects.vercel.app',
  'https://web-git-main-kapil-dev-sapkotas-projects.vercel.app',
]);

  app.enableCors({
    origin: (origin: string, callback: (arg0: Error | null, arg1: boolean | undefined) => void) => {
      if (!origin || allowedOrigins.has(origin)) {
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

  await app.init();

  return app.getHttpAdapter().getInstance();
}

export default async function handler(req: Request, res: Response) {
  appPromise ??= createApp();

  const expressApp = await appPromise;

  return expressApp(req, res);
}