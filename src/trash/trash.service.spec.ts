import { NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import { TrashService } from './trash.service.js';

describe('TrashService', () => {
  let service: TrashService;
  let prisma: {
    supportTicket: {
      findMany: ReturnType<typeof vi.fn>;
      findFirst: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
      delete: ReturnType<typeof vi.fn>;
    };
    consultationRequest: {
      findMany: ReturnType<typeof vi.fn>;
      findFirst: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
      delete: ReturnType<typeof vi.fn>;
    };
  };

  beforeEach(() => {
    prisma = {
      supportTicket: {
        findMany: vi.fn(),
        findFirst: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      consultationRequest: {
        findMany: vi.fn(),
        findFirst: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
    };
    service = new TrashService(prisma as unknown as PrismaService);
  });

  it('lists trashed tickets and consultations with counts', async () => {
    prisma.supportTicket.findMany.mockResolvedValue([{ id: 't1' }]);
    prisma.consultationRequest.findMany.mockResolvedValue([
      { id: 'c1' },
      { id: 'c2' },
    ]);

    const res = await service.listAll();
    expect(res.counts).toEqual({
      tickets: 1,
      consultations: 2,
      total: 3,
    });
  });

  it('restores a soft-deleted ticket', async () => {
    prisma.supportTicket.findFirst.mockResolvedValue({
      id: 't1',
      deletedAt: new Date(),
    });
    prisma.supportTicket.update.mockResolvedValue({ id: 't1', deletedAt: null });

    await service.restoreTicket('t1');
    expect(prisma.supportTicket.update).toHaveBeenCalledWith({
      where: { id: 't1' },
      data: { deletedAt: null },
    });
  });

  it('throws NotFound for missing trashed items', async () => {
    prisma.consultationRequest.findFirst.mockResolvedValue(null);
    await expect(service.restoreConsultation('missing')).rejects.toThrow(
      NotFoundException,
    );
  });
});
