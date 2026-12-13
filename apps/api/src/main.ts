import type { Request, Response } from 'express';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { configureApp } from './app.setup.js';
import { configureMidasHttp } from './modules/midas/auth/midas-http.js';

let appPromise: Promise<ReturnType<typeof createApp>> | undefined;

async function createApp() {
  const app = await NestFactory.create(AppModule,  { abortOnError: false });

  configureApp(app);
  configureMidasHttp(app);

  await app.init();

  return app.getHttpAdapter().getInstance();
}

export default async function handler(req: Request, res: Response) {
  appPromise ??= createApp();

  const expressApp = await appPromise;

  return expressApp(req, res);
}
