import { BadRequestException, NotFoundException } from '@nestjs/common';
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
    user: {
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
      user: {
        findMany: vi.fn(),
        findFirst: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
    };
    service = new TrashService(prisma as unknown as PrismaService);
  });

  it('lists trashed tickets, consultations, and blocked users with counts', async () => {
    prisma.supportTicket.findMany.mockResolvedValue([{ id: 't1' }]);
    prisma.consultationRequest.findMany.mockResolvedValue([
      { id: 'c1' },
      { id: 'c2' },
    ]);
    prisma.user.findMany.mockResolvedValue([{ id: 'u1', isActive: false }]);

    const res = await service.listAll();
    expect(res.counts).toEqual({
      tickets: 1,
      consultations: 2,
      users: 1,
      total: 4,
    });
  });

  it('restores a soft-deleted ticket and a blocked user', async () => {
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

    prisma.user.findFirst.mockResolvedValue({ id: 'u1', isActive: false });
    prisma.user.update.mockResolvedValue({
      id: 'u1',
      isActive: true,
      deletedAt: null,
    });

    await service.restoreUser('u1');
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: 'u1' },
      data: { isActive: true, deletedAt: null },
    });
  });

  it('prevents permanently deleting self and throws NotFound for missing items', async () => {
    await expect(
      service.permanentDeleteUser('admin-1', 'admin-1'),
    ).rejects.toThrow(BadRequestException);

    prisma.consultationRequest.findFirst.mockResolvedValue(null);
    await expect(service.restoreConsultation('missing')).rejects.toThrow(
      NotFoundException,
    );
  });
});
