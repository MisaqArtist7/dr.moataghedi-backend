import {
  Injectable,
  Logger,
  OnApplicationShutdown,
  OnModuleDestroy,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import { PrismaClient } from '../generated/prisma/client.js';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleDestroy, OnApplicationShutdown
{
  private readonly logger = new Logger(PrismaService.name);
  private readonly pool: Pool;
  private isClosing = false;

  constructor(config: ConfigService) {
    const connectionString = config.getOrThrow<string>('DATABASE_URL');
    const maxConnections = Number(config.get<string>('DB_POOL_MAX', '10'));

    const pool = new Pool({
      connectionString,
      max: maxConnections,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
    });

    const adapter = new PrismaPg(pool);
    super({ adapter });
    this.pool = pool;
  }

  async onModuleDestroy(): Promise<void> {
    await this.closeConnections('module destroy');
  }

  async onApplicationShutdown(signal?: string): Promise<void> {
    await this.closeConnections(signal ?? 'shutdown');
  }

  private async closeConnections(reason: string): Promise<void> {
    if (this.isClosing) {
      return;
    }
    this.isClosing = true;
    this.logger.log(`Closing PostgreSQL connection pool (${reason})...`);
    await this.$disconnect();
    await this.pool.end();
    this.logger.log('PostgreSQL connection pool closed cleanly.');
  }
}
