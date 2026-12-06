import { NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import { NotificationsService } from './notifications.service.js';

function createMocks() {
  const prisma = {
    notification: {
      create: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
  };
  const service = new NotificationsService(prisma as unknown as PrismaService);
  return { prisma, service };
}

describe('NotificationsService', () => {
  it('returns paginated notifications with unreadCount', async () => {
    const { prisma, service } = createMocks();
    prisma.notification.findMany.mockResolvedValue([
      { id: 'n-1', title: 'تعیین زمان ویزیت حضوری', isRead: false },
    ]);
    prisma.notification.count
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(1);

    const result = await service.findMine('user-1', {
      page: 1,
      limit: 20,
      unreadOnly: false,
    });

    expect(result.data).toHaveLength(1);
    expect(result.meta.unreadCount).toBe(1);
  });

  it('marks an owned notification as read', async () => {
    const { prisma, service } = createMocks();
    prisma.notification.findFirst.mockResolvedValue({
      id: 'n-1',
      userId: 'user-1',
      isRead: false,
    });
    prisma.notification.update.mockResolvedValue({
      id: 'n-1',
      userId: 'user-1',
      isRead: true,
    });

    const updated = await service.markAsRead('user-1', 'n-1');

    expect(updated.isRead).toBe(true);
    expect(prisma.notification.update).toHaveBeenCalledTimes(1);
  });

  it('throws NotFoundException when marking another user notification', async () => {
    const { prisma, service } = createMocks();
    prisma.notification.findFirst.mockResolvedValue(null);

    await expect(service.markAsRead('user-1', 'n-other')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('marks all unread notifications as read', async () => {
    const { prisma, service } = createMocks();
    prisma.notification.updateMany.mockResolvedValue({ count: 3 });

    const result = await service.markAllAsRead('user-1');

    expect(result).toEqual({ updatedCount: 3 });
  });
});
