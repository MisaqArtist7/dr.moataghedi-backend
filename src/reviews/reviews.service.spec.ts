import { NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ReviewStatus } from '../generated/prisma/client.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { ReviewsService } from './reviews.service.js';

describe('ReviewsService', () => {
  let service: ReviewsService;
  let prisma: {
    patientReview: {
      findMany: ReturnType<typeof vi.fn>;
      count: ReturnType<typeof vi.fn>;
      aggregate: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
      delete: ReturnType<typeof vi.fn>;
    };
  };

  beforeEach(() => {
    prisma = {
      patientReview: {
        findMany: vi.fn(),
        count: vi.fn(),
        aggregate: vi.fn(),
        create: vi.fn(),
        findUnique: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
    };
    service = new ReviewsService(prisma as unknown as PrismaService);
  });

  it('creates public reviews in PENDING status and links userId when provided', async () => {
    prisma.patientReview.create.mockResolvedValue({
      id: 'rev-1',
      patientName: 'سارا م.',
      rating: 5,
      comment: 'نتیجه عمل بسیار طبیعی و رضایت‌بخش بود.',
      procedureType: 'رینوپلاستی طبیعی',
      postOpDuration: '۶ ماه پس از عمل',
      wouldRecommend: true,
      isFeatured: false,
      staffReply: null,
      createdAt: new Date(),
    });

    const result = await service.createPublic(
      {
        patientName: 'سارا م.',
        rating: 5,
        comment: 'نتیجه عمل بسیار طبیعی و رضایت‌بخش بود.',
        procedureType: 'رینوپلاستی طبیعی',
        postOpDuration: '۶ ماه پس از عمل',
        wouldRecommend: true,
        phone: '09123456789',
      },
      'user-123',
    );

    expect(result.id).toBe('rev-1');
    expect(prisma.patientReview.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: ReviewStatus.PENDING,
          isFeatured: false,
          userId: 'user-123',
          phone: '09123456789',
        }),
      }),
    );
  });

  it('returns only approved reviews and computed summary for public listing', async () => {
    prisma.patientReview.findMany.mockResolvedValue([
      {
        id: 'rev-1',
        patientName: 'سارا م.',
        rating: 5,
        comment: 'عالی بود',
      },
    ]);
    prisma.patientReview.count
      .mockResolvedValueOnce(2) // total approved matching filter
      .mockResolvedValueOnce(2); // recommendCount
    prisma.patientReview.aggregate.mockResolvedValue({
      _count: { _all: 2 },
      _avg: { rating: 4.5 },
    });

    const res = await service.listPublic({ page: 1, limit: 6 });

    expect(res.data.items).toHaveLength(1);
    expect(res.data.summary).toEqual({
      totalApproved: 2,
      averageRating: 4.5,
      recommendPercentage: 100,
    });
    expect(res.meta.total).toBe(2);
    expect(prisma.patientReview.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { status: ReviewStatus.APPROVED },
      }),
    );
  });

  it('sets reviewedById and reviewedAt when staff changes review status', async () => {
    prisma.patientReview.findUnique.mockResolvedValue({
      id: 'rev-1',
      status: ReviewStatus.PENDING,
    });
    prisma.patientReview.update.mockResolvedValue({
      id: 'rev-1',
      status: ReviewStatus.APPROVED,
    });

    await service.updateAdmin(
      'rev-1',
      { status: ReviewStatus.APPROVED, isFeatured: true },
      'admin-1',
    );

    expect(prisma.patientReview.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'rev-1' },
        data: expect.objectContaining({
          status: ReviewStatus.APPROVED,
          isFeatured: true,
          reviewedById: 'admin-1',
          reviewedAt: expect.any(Date),
        }),
      }),
    );
  });

  it('throws NotFoundException when updating or deleting missing review', async () => {
    prisma.patientReview.findUnique.mockResolvedValue(null);

    await expect(
      service.updateAdmin('missing-id', { isFeatured: true }, 'admin-1'),
    ).rejects.toThrow(NotFoundException);

    await expect(service.removeAdmin('missing-id')).rejects.toThrow(
      NotFoundException,
    );
  });
});
