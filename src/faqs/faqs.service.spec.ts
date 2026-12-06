import { NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { FaqPhase } from '../generated/prisma/client.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { FaqsService } from './faqs.service.js';

function createMocks() {
  const prisma = {
    faq: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
  };
  const service = new FaqsService(prisma as unknown as PrismaService);
  return { prisma, service };
}

describe('FaqsService', () => {
  it('filters public FAQs by phase when provided', async () => {
    const { prisma, service } = createMocks();
    prisma.faq.findMany.mockResolvedValue([]);

    await service.listFaqs({ phase: FaqPhase.BEFORE_SURGERY }, false);

    expect(prisma.faq.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          isPublished: true,
          phase: FaqPhase.BEFORE_SURGERY,
        }),
      }),
    );
  });

  it('creates an FAQ with phase and tag', async () => {
    const { prisma, service } = createMocks();
    const input = {
      phase: FaqPhase.BEFORE_SURGERY,
      tag: 'داروها و مکمل‌ها',
      question: 'چند روز قبل از عمل چه داروهایی را باید قطع کنم؟',
      answer: '۱۰ تا ۱۴ روز قبل داروهای رقیق‌کننده خون را قطع کنید.',
      sortOrder: 0,
      isPublished: true,
    };
    prisma.faq.create.mockResolvedValue({ id: 'faq-1', ...input });

    const created = await service.createFaq(input);

    expect(prisma.faq.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: input }),
    );
    expect(created.tag).toBe('داروها و مکمل‌ها');
  });

  it('throws NotFoundException when updating a missing FAQ', async () => {
    const { prisma, service } = createMocks();
    prisma.faq.findUnique.mockResolvedValue(null);

    await expect(
      service.updateFaq('missing-id', { question: 'سوال جدید' }),
    ).rejects.toThrow(NotFoundException);
  });

  it('deletes an existing FAQ and throws NotFoundException if missing', async () => {
    const { prisma, service } = createMocks();
    prisma.faq.findUnique.mockResolvedValueOnce({ id: 'faq-1' });
    prisma.faq.delete.mockResolvedValue({ id: 'faq-1' });

    const res = await service.deleteFaq('faq-1');
    expect(res).toEqual({ deleted: true });

    prisma.faq.findUnique.mockResolvedValueOnce(null);
    await expect(service.deleteFaq('missing-id')).rejects.toThrow(
      NotFoundException,
    );
  });
});
