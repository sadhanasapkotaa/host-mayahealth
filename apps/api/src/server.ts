import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { configureApp } from './app.setup.js';
import { configureMidasHttp } from './modules/midas/auth/midas-http.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  configureApp(app);
  configureMidasHttp(app);

  console.log('Mongo URI loaded:', !!process.env.MONGODB_URI, 'JWT access:', !!process.env.JWT_ACCESS_SECRET);

  await app.listen(process.env.PORT ?? 3001);
}

bootstrap();
