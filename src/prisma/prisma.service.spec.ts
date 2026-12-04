import { ConfigService } from '@nestjs/config';
import { describe, expect, it, vi } from 'vitest';
import { PrismaService } from './prisma.service.js';

describe('PrismaService', () => {
  it('disconnects Prisma client and closes pg pool once on graceful shutdown', async () => {
    const config = {
      getOrThrow: vi
        .fn()
        .mockReturnValue('postgresql://user:pass@localhost:5432/test_db'),
      get: vi.fn().mockReturnValue('10'),
    } as unknown as ConfigService;

    const service = new PrismaService(config);
    const disconnectSpy = vi
      .spyOn(service, '$disconnect')
      .mockResolvedValue(undefined);
    const poolEndSpy = vi
      .spyOn((service as unknown as { pool: { end: () => Promise<void> } }).pool, 'end')
      .mockResolvedValue(undefined);

    await service.onModuleDestroy();
    await service.onApplicationShutdown('SIGTERM');

    expect(disconnectSpy).toHaveBeenCalledTimes(1);
    expect(poolEndSpy).toHaveBeenCalledTimes(1);
  });
});
