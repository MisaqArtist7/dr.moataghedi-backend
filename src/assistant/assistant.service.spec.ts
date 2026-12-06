import { NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import { AssistantService } from './assistant.service.js';

function createMocks() {
  const prisma = {
    assistantTopic: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
  };
  const service = new AssistantService(prisma as unknown as PrismaService);
  return { prisma, service };
}

describe('AssistantService', () => {
  it('creates a new assistant topic', async () => {
    const { prisma, service } = createMocks();
    const input = {
      title: 'هزینه جراحی بینی چقدر است؟',
      answer: 'هزینه جراحی پس از معاینه حضوری تعیین می‌شود.',
      sortOrder: 1,
      isActive: true,
    };
    prisma.assistantTopic.create.mockResolvedValue({ id: 't-1', ...input });

    const created = await service.createTopic(input);

    expect(prisma.assistantTopic.create).toHaveBeenCalledWith({ data: input });
    expect(created.id).toBe('t-1');
  });

  it('updates an existing assistant topic', async () => {
    const { prisma, service } = createMocks();
    prisma.assistantTopic.findUnique.mockResolvedValue({ id: 't-1' });
    prisma.assistantTopic.update.mockResolvedValue({
      id: 't-1',
      title: 'سوال ویرایش‌شده',
      isActive: false,
    });

    const updated = await service.updateTopic('t-1', {
      title: 'سوال ویرایش‌شده',
      isActive: false,
    });

    expect(prisma.assistantTopic.update).toHaveBeenCalledWith({
      where: { id: 't-1' },
      data: { title: 'سوال ویرایش‌شده', isActive: false },
    });
    expect(updated.isActive).toBe(false);
  });

  it('throws NotFoundException when updating a missing topic', async () => {
    const { prisma, service } = createMocks();
    prisma.assistantTopic.findUnique.mockResolvedValue(null);

    await expect(
      service.updateTopic('missing', { title: 'سوال' }),
    ).rejects.toThrow(NotFoundException);
  });

  it('deletes an existing assistant topic', async () => {
    const { prisma, service } = createMocks();
    prisma.assistantTopic.findUnique.mockResolvedValue({ id: 't-1' });
    prisma.assistantTopic.delete.mockResolvedValue({ id: 't-1' });

    const res = await service.deleteTopic('t-1');

    expect(prisma.assistantTopic.delete).toHaveBeenCalledWith({
      where: { id: 't-1' },
    });
    expect(res).toEqual({ deleted: true });
  });

  it('throws NotFoundException when deleting a missing topic', async () => {
    const { prisma, service } = createMocks();
    prisma.assistantTopic.findUnique.mockResolvedValue(null);

    await expect(service.deleteTopic('missing')).rejects.toThrow(
      NotFoundException,
    );
  });
});
