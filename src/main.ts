import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import cookieParser from 'cookie-parser';
import { AppModule, ObserveInstrument } from './app.module.js';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create(AppModule, {
    instrument: ObserveInstrument,
  });

  app.use(cookieParser());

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
