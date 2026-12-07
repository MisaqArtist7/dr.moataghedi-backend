import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import { AppModule, ObserveInstrument } from './app.module.js';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    instrument: ObserveInstrument,
  });

  app.useBodyParser('json', { limit: '12mb' });
  app.use(cookieParser());

  const uploadsDir = join(process.cwd(), 'uploads');
  mkdirSync(uploadsDir, { recursive: true });
  app.useStaticAssets(uploadsDir, { prefix: '/uploads/' });

  const config = app.get(ConfigService);
  const corsOrigins = config
    .get<string>(
      'CORS_ORIGINS',
      'http://localhost:3000,http://127.0.0.1:3000',
    )
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.enableCors({
    origin: corsOrigins,
    methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'Accept',
      'X-Requested-With',
    ],
    credentials: true,
  });

  app.setGlobalPrefix('api/v1', { exclude: [''] });

  // Enables graceful shutdown on SIGINT / SIGTERM:
  // stops accepting new requests, finishes in-flight ones, then closes DB pools.
  app.enableShutdownHooks();

  const port = Number(config.get<string>('PORT', '4000'));
  await app.listen(port);

  logger.log(`API running on http://localhost:${port}/api/v1`);
  logger.log(`Allowed CORS origins: ${corsOrigins.join(', ')}`);
}
await bootstrap();
