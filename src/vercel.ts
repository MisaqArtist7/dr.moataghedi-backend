import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import type { Request, Response } from 'express';
import { AppModule, ObserveInstrument } from './app.module.js';

type ExpressHandler = (req: Request, res: Response) => void;

let cachedHandlerPromise: Promise<ExpressHandler> | null = null;

async function createHandler(): Promise<ExpressHandler> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    instrument: ObserveInstrument,
  });

  app.useBodyParser('json', { limit: '12mb' });
  app.use(cookieParser());

  const uploadsDir = process.env.VERCEL
    ? join('/tmp', 'uploads')
    : join(process.cwd(), 'uploads');
  try {
    mkdirSync(uploadsDir, { recursive: true });
    app.useStaticAssets(uploadsDir, { prefix: '/uploads/' });
  } catch {
    // Ignore read-only filesystem errors in serverless environments
  }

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

  await app.init();
  return app.getHttpAdapter().getInstance() as ExpressHandler;
}

export default async function handler(req: Request, res: Response) {
  if (!cachedHandlerPromise) {
    cachedHandlerPromise = createHandler();
  }
  const expressApp = await cachedHandlerPromise;
  expressApp(req, res);
}
