import { BadRequestException, NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { NoseType } from '../generated/prisma/client.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { GalleryService } from './gallery.service.js';

function createMocks() {
  const prisma = {
    galleryCategory: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    galleryItem: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      count: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
  };
  const service = new GalleryService(prisma as unknown as PrismaService);
  return { prisma, service };
}

describe('GalleryService', () => {
  it('auto-generates a slug when creating a category without one', async () => {
    const { prisma, service } = createMocks();
    prisma.galleryCategory.create.mockImplementation(({ data }) =>
      Promise.resolve({ id: 'cat-1', ...data }),
    );

    const created = await service.createCategory({
      name: 'بینی طبیعی',
      sortOrder: 0,
      isActive: true,
    });

    expect(created.slug).toMatch(/^cat-[a-f0-9]{8}$/);
    expect(created.name).toBe('بینی طبیعی');
  });

  it('rejects invalid image data URLs and oversized uploads', async () => {
    const { service } = createMocks();

    await expect(
      service.uploadImage({ dataUrl: 'data:text/plain;base64,aGVsbG8=' }),
    ).rejects.toThrow(BadRequestException);

    const oversizedBase64 = Buffer.alloc(6 * 1024 * 1024 + 10, 1).toString(
      'base64',
    );
    await expect(
      service.uploadImage({
        dataUrl: `data:image/png;base64,${oversizedBase64}`,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('normalizes empty afterImageUrl to null for combined photos on create', async () => {
    const { prisma, service } = createMocks();
    prisma.galleryItem.create.mockImplementation(({ data }) =>
      Promise.resolve({ id: 'item-1', ...data }),
    );

    const created = await service.createItem(
      {
        title: 'رینوپلاستی طبیعی — نمای نیم‌رخ',
        summary: 'اصلاح قوز بینی با حفظ قوس طبیعی',
        description: 'توضیح تکمیلی برای مودال',
        categoryId: '11111111-1111-1111-1111-111111111111',
        noseType: NoseType.BONY,
        postOpDuration: '۵ ماه پس از عمل',
        beforeImageUrl: '/uploads/gallery/sample.jpg',
        beforeLabel: 'قبل',
        afterImageUrl: '',
        afterLabel: 'بعد',
        isFeatured: true,
        isPublished: true,
        sortOrder: 0,
      },
      'user-1',
    );

    expect(created.slug).toMatch(/^case-[a-f0-9]{8}$/);
    expect(created.afterImageUrl).toBeNull();
    expect(created.createdById).toBe('user-1');
  });

  it('filters public gallery items by featured flag and published status', async () => {
    const { prisma, service } = createMocks();
    prisma.galleryItem.findMany.mockResolvedValue([]);
    prisma.galleryItem.count.mockResolvedValue(0);

    await service.listItems({ page: 1, limit: 6, featured: true }, false);

    expect(prisma.galleryItem.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          deletedAt: null,
          isPublished: true,
          isFeatured: true,
        }),
        take: 6,
      }),
    );
  });

  it('soft-deletes an existing item and throws NotFoundException when missing', async () => {
    const { prisma, service } = createMocks();
    prisma.galleryItem.findFirst.mockResolvedValueOnce({ id: 'item-1' });
    prisma.galleryItem.update.mockResolvedValue({ id: 'item-1' });

    const res = await service.softDeleteItem('item-1');
    expect(res).toEqual({ deleted: true });
    expect(prisma.galleryItem.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'item-1' },
        data: expect.objectContaining({
          isPublished: false,
          deletedAt: expect.any(Date),
        }),
      }),
    );

    prisma.galleryItem.findFirst.mockResolvedValueOnce(null);
    await expect(service.softDeleteItem('missing')).rejects.toThrow(
      NotFoundException,
    );
  });
});
