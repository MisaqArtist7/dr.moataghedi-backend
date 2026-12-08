import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, ReviewStatus } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type {
  CreateAdminReviewInput,
  CreatePublicReviewInput,
  ListAdminReviewsQuery,
  ListPublicReviewsQuery,
  UpdateAdminReviewInput,
} from './reviews.schemas.js';

const PUBLIC_REVIEW_SELECT = {
  id: true,
  patientName: true,
  rating: true,
  comment: true,
  procedureType: true,
  postOpDuration: true,
  wouldRecommend: true,
  isFeatured: true,
  staffReply: true,
  createdAt: true,
} satisfies Prisma.PatientReviewSelect;

const ADMIN_REVIEW_SELECT = {
  ...PUBLIC_REVIEW_SELECT,
  phone: true,
  status: true,
  userId: true,
  reviewedById: true,
  reviewedAt: true,
  updatedAt: true,
  reviewedBy: {
    select: {
      id: true,
      fullName: true,
      phone: true,
      role: true,
    },
  },
} satisfies Prisma.PatientReviewSelect;

@Injectable()
export class ReviewsService {
  constructor(private readonly prisma: PrismaService) {}

  async listPublic(query: ListPublicReviewsQuery) {
    const { page, limit, featured } = query;
    const where: Prisma.PatientReviewWhereInput = {
      status: ReviewStatus.APPROVED,
      ...(featured !== undefined ? { isFeatured: featured } : {}),
    };

    const [items, total, summary] = await Promise.all([
      this.prisma.patientReview.findMany({
        where,
        select: PUBLIC_REVIEW_SELECT,
        orderBy: [{ isFeatured: 'desc' }, { createdAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.patientReview.count({ where }),
      this.getPublicSummary(),
    ]);

    return {
      data: {
        items,
        summary,
      },
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getPublicSummary() {
    const approvedWhere: Prisma.PatientReviewWhereInput = {
      status: ReviewStatus.APPROVED,
    };

    const [agg, recommendCount] = await Promise.all([
      this.prisma.patientReview.aggregate({
        where: approvedWhere,
        _count: { _all: true },
        _avg: { rating: true },
      }),
      this.prisma.patientReview.count({
        where: { ...approvedWhere, wouldRecommend: true },
      }),
    ]);

    const totalApproved = agg._count._all;
    const averageRating =
      totalApproved > 0 && agg._avg.rating !== null
        ? Number(agg._avg.rating.toFixed(1))
        : 0;
    const recommendPercentage =
      totalApproved > 0
        ? Math.round((recommendCount / totalApproved) * 100)
        : 0;

    return {
      totalApproved,
      averageRating,
      recommendPercentage,
    };
  }

  async createPublic(data: CreatePublicReviewInput, userId?: string) {
    return this.prisma.patientReview.create({
      data: {
        patientName: data.patientName,
        rating: data.rating,
        comment: data.comment,
        procedureType: data.procedureType ?? null,
        postOpDuration: data.postOpDuration ?? null,
        wouldRecommend: data.wouldRecommend,
        phone: data.phone ?? null,
        status: ReviewStatus.PENDING,
        isFeatured: false,
        userId: userId ?? null,
      },
      select: PUBLIC_REVIEW_SELECT,
    });
  }

  async listAdmin(query: ListAdminReviewsQuery) {
    const { page, limit, status, search } = query;
    const where: Prisma.PatientReviewWhereInput = {
      ...(status ? { status } : {}),
      ...(search
        ? {
            OR: [
              { patientName: { contains: search, mode: 'insensitive' } },
              { comment: { contains: search, mode: 'insensitive' } },
              { procedureType: { contains: search, mode: 'insensitive' } },
              { phone: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total, pendingCount, approvedCount, rejectedCount, summary] =
      await Promise.all([
        this.prisma.patientReview.findMany({
          where,
          select: ADMIN_REVIEW_SELECT,
          orderBy: [{ createdAt: 'desc' }],
          skip: (page - 1) * limit,
          take: limit,
        }),
        this.prisma.patientReview.count({ where }),
        this.prisma.patientReview.count({
          where: { status: ReviewStatus.PENDING },
        }),
        this.prisma.patientReview.count({
          where: { status: ReviewStatus.APPROVED },
        }),
        this.prisma.patientReview.count({
          where: { status: ReviewStatus.REJECTED },
        }),
        this.getPublicSummary(),
      ]);

    return {
      data: {
        items,
        stats: {
          total: pendingCount + approvedCount + rejectedCount,
          pending: pendingCount,
          approved: approvedCount,
          rejected: rejectedCount,
          averageRating: summary.averageRating,
          recommendPercentage: summary.recommendPercentage,
        },
      },
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async createAdmin(data: CreateAdminReviewInput, staffUserId: string) {
    return this.prisma.patientReview.create({
      data: {
        patientName: data.patientName,
        rating: data.rating,
        comment: data.comment,
        procedureType: data.procedureType ?? null,
        postOpDuration: data.postOpDuration ?? null,
        wouldRecommend: data.wouldRecommend,
        phone: data.phone ?? null,
        status: data.status,
        isFeatured: data.isFeatured,
        staffReply: data.staffReply ?? null,
        reviewedById: staffUserId,
        reviewedAt: new Date(),
      },
      select: ADMIN_REVIEW_SELECT,
    });
  }

  async updateAdmin(
    id: string,
    data: UpdateAdminReviewInput,
    staffUserId: string,
  ) {
    const existing = await this.prisma.patientReview.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Review not found');
    }

    const statusChanged =
      data.status !== undefined && data.status !== existing.status;

    return this.prisma.patientReview.update({
      where: { id },
      data: {
        ...data,
        ...(statusChanged
          ? {
              reviewedById: staffUserId,
              reviewedAt: new Date(),
            }
          : {}),
      },
      select: ADMIN_REVIEW_SELECT,
    });
  }

  async removeAdmin(id: string) {
    const existing = await this.prisma.patientReview.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Review not found');
    }

    await this.prisma.patientReview.delete({ where: { id } });
    return { deleted: true };
  }
}
