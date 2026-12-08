import { Injectable, NotFoundException } from '@nestjs/common';
import {
  ConsultationStatus,
  NotificationType,
  type Prisma,
} from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { ListMyNotificationsQuery } from './notifications.schemas.js';

export interface CreateNotificationInput {
  userId: string;
  type?: NotificationType;
  title: string;
  body: string;
  consultationId?: string | null;
  metadata?: Prisma.InputJsonValue;
}

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  create(input: CreateNotificationInput) {
    return this.prisma.notification.create({
      data: {
        userId: input.userId,
        type: input.type ?? NotificationType.GENERAL,
        title: input.title,
        body: input.body,
        consultationId: input.consultationId ?? null,
        metadata: input.metadata,
      },
    });
  }

  async findMine(userId: string, query: ListMyNotificationsQuery) {
    const activeFilter: Prisma.NotificationWhereInput = {
      userId,
      OR: [
        { consultationId: null },
        {
          consultation: {
            deletedAt: null,
            status: {
              notIn: [ConsultationStatus.CANCELLED, ConsultationStatus.CLOSED],
            },
          },
        },
      ],
    };

    const where: Prisma.NotificationWhereInput = {
      ...activeFilter,
      ...(query.unreadOnly ? { isRead: false } : {}),
    };

    const [items, total, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.notification.count({ where }),
      this.prisma.notification.count({
        where: { ...activeFilter, isRead: false },
      }),
    ]);

    return {
      data: items,
      meta: {
        total,
        unreadCount,
        page: query.page,
        limit: query.limit,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  async getUnreadCount(userId: string) {
    const unreadCount = await this.prisma.notification.count({
      where: { userId, isRead: false },
    });
    return { unreadCount };
  }

  async markAsRead(userId: string, id: string) {
    const existing = await this.prisma.notification.findFirst({
      where: { id, userId },
    });
    if (!existing) {
      throw new NotFoundException('Notification not found');
    }
    if (existing.isRead) {
      return existing;
    }

    return this.prisma.notification.update({
      where: { id },
      data: {
        isRead: true,
        readAt: new Date(),
      },
    });
  }

  async markAllAsRead(userId: string) {
    const result = await this.prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: {
        isRead: true,
        readAt: new Date(),
      },
    });
    return { updatedCount: result.count };
  }
}
