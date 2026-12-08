import { BadRequestException, NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import {
  ConsultationStatus,
  ConsultationType,
  NotificationType,
} from '../generated/prisma/client.js';
import type { NotificationsService } from '../notifications/notifications.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { SmsService } from '../sms/sms.service.js';
import { ConsultationsService } from './consultations.service.js';

function createMocks() {
  const prisma = {
    consultationRequest: {
      findFirst: vi.fn(),
      aggregate: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn().mockResolvedValue({ count: 0 }),
      groupBy: vi.fn(),
    },
    notification: {
      deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
    },
    user: {
      findFirst: vi.fn(),
    },
  };
  const smsService = {
    sendMessage: vi.fn().mockResolvedValue({ delivered: true, mode: 'test' }),
  };
  const notificationsService = {
    create: vi.fn().mockResolvedValue({ id: 'notif-1' }),
  };
  const service = new ConsultationsService(
    prisma as unknown as PrismaService,
    smsService as unknown as SmsService,
    notificationsService as unknown as NotificationsService,
  );
  return { prisma, smsService, notificationsService, service };
}

describe('ConsultationsService', () => {
  it('returns separate stats for in-person and online visits', async () => {
    const { prisma, service } = createMocks();
    prisma.consultationRequest.groupBy.mockResolvedValue([
      {
        type: ConsultationType.IN_PERSON,
        status: ConsultationStatus.PENDING,
        _count: { _all: 3 },
      },
      {
        type: ConsultationType.IN_PERSON,
        status: ConsultationStatus.CONFIRMED,
        _count: { _all: 2 },
      },
      {
        type: ConsultationType.ONLINE,
        status: ConsultationStatus.PENDING,
        _count: { _all: 4 },
      },
    ]);

    const stats = await service.getStats();

    expect(stats).toEqual({
      inPerson: {
        total: 5,
        pending: 3,
        confirmed: 2,
        completed: 0,
        cancelled: 0,
        closed: 0,
      },
      online: {
        total: 4,
        pending: 4,
        confirmed: 0,
        completed: 0,
        cancelled: 0,
        closed: 0,
      },
    });
  });

  it('schedules an IN_PERSON visit, sends SMS, and creates a patient notification', async () => {
    const { prisma, smsService, notificationsService, service } = createMocks();
    const scheduledAt = new Date('2026-12-10T13:00:00.000Z');

    prisma.consultationRequest.findFirst.mockResolvedValue({
      id: 'c-1',
      userId: 'user-1',
      phone: '09123456789',
      trackingCode: 'DR-123456',
      type: ConsultationType.IN_PERSON,
    });
    prisma.consultationRequest.update.mockResolvedValue({
      id: 'c-1',
      userId: 'user-1',
      phone: '09123456789',
      trackingCode: 'DR-123456',
      type: ConsultationType.IN_PERSON,
      scheduledAt,
      queueNumber: 12,
      clinicMessage: 'ساعت ۱۶:۳۰ در مطب حضور داشته باشید. نوبت شما ۱۲ است.',
      status: ConsultationStatus.CONFIRMED,
    });

    const result = await service.scheduleVisit(
      'c-1',
      {
        scheduledAt,
        queueNumber: 12,
        clinicMessage: 'ساعت ۱۶:۳۰ در مطب حضور داشته باشید. نوبت شما ۱۲ است.',
        sendSms: true,
      },
      'admin-1',
    );

    expect(prisma.consultationRequest.aggregate).not.toHaveBeenCalled();
    expect(notificationsService.create).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'user-1',
        type: NotificationType.VISIT_SCHEDULED,
        title: 'تعیین زمان ویزیت حضوری',
        consultationId: 'c-1',
      }),
    );
    expect(smsService.sendMessage).toHaveBeenCalledWith(
      '09123456789',
      expect.stringContaining('DR-123456'),
    );
    expect(result.queueNumber).toBe(12);
  });

  it('schedules an ONLINE visit without queueNumber and resolves user by phone for notification', async () => {
    const { prisma, smsService, notificationsService, service } = createMocks();
    const scheduledAt = new Date('2026-12-10T13:00:00.000Z');

    prisma.consultationRequest.findFirst.mockResolvedValue({
      id: 'c-2',
      userId: null,
      phone: '09120001122',
      trackingCode: 'DR-654321',
      type: ConsultationType.ONLINE,
    });
    prisma.consultationRequest.update.mockImplementation(
      async (args: { data: Record<string, unknown> }) => ({
        id: 'c-2',
        userId: null,
        phone: '09120001122',
        trackingCode: 'DR-654321',
        type: ConsultationType.ONLINE,
        ...args.data,
      }),
    );
    prisma.user.findFirst.mockResolvedValue({ id: 'user-by-phone' });

    const result = await service.scheduleVisit(
      'c-2',
      { scheduledAt, sendSms: false },
      'admin-1',
    );

    expect(result.queueNumber).toBeNull();
    expect(result.clinicMessage).toContain('ویزیت آنلاین');
    expect(result.clinicMessage).toContain('۱۲ تا ۱');
    expect(notificationsService.create).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'user-by-phone',
        title: 'تعیین زمان ویزیت آنلاین',
      }),
    );
    expect(smsService.sendMessage).not.toHaveBeenCalled();
  });

  it('throws NotFoundException if consultation does not exist', async () => {
    const { prisma, service } = createMocks();
    prisma.consultationRequest.findFirst.mockResolvedValue(null);

    await expect(
      service.scheduleVisit(
        'missing-id',
        { scheduledAt: new Date('2026-12-10T13:00:00.000Z'), sendSms: true },
        'admin-1',
      ),
    ).rejects.toThrow(NotFoundException);
  });

  it('allows patient to cancel their own PENDING consultation', async () => {
    const { prisma, service } = createMocks();
    prisma.consultationRequest.findFirst.mockResolvedValue({
      id: 'c-10',
      userId: 'user-1',
      phone: '09123456789',
      status: ConsultationStatus.PENDING,
    });
    prisma.consultationRequest.update.mockResolvedValue({
      id: 'c-10',
      status: ConsultationStatus.CANCELLED,
    });

    const result = await service.cancelMyConsultation(
      'c-10',
      'user-1',
      '09123456789',
    );

    expect(result.status).toBe(ConsultationStatus.CANCELLED);
    expect(prisma.consultationRequest.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'c-10' },
        data: { status: ConsultationStatus.CANCELLED },
      }),
    );
  });

  it('prevents patient from cancelling a consultation after staff has responded', async () => {
    const { prisma, service } = createMocks();
    prisma.consultationRequest.findFirst.mockResolvedValue({
      id: 'c-11',
      userId: 'user-1',
      phone: '09123456789',
      status: ConsultationStatus.CONFIRMED,
    });

    await expect(
      service.cancelMyConsultation('c-11', 'user-1', '09123456789'),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.consultationRequest.update).not.toHaveBeenCalled();
  });

  it('automatically closes COMPLETED consultations 1 day after scheduledAt', async () => {
    const { prisma, service } = createMocks();
    prisma.consultationRequest.updateMany.mockResolvedValue({ count: 2 });

    const res = await service.autoCloseExpiredConsultations();

    expect(res.count).toBe(2);
    expect(prisma.consultationRequest.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          deletedAt: null,
          status: ConsultationStatus.COMPLETED,
          scheduledAt: { lte: expect.any(Date) },
        }),
        data: { status: ConsultationStatus.CLOSED },
      }),
    );
  });
});
