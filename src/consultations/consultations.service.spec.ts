import { NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { ConsultationStatus } from '../generated/prisma/client.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { SmsService } from '../sms/sms.service.js';
import { ConsultationsService } from './consultations.service.js';

function createMocks() {
  const prisma = {
    consultationRequest: {
      findFirst: vi.fn(),
      aggregate: vi.fn(),
      update: vi.fn(),
    },
  };
  const smsService = {
    sendMessage: vi.fn().mockResolvedValue({ delivered: true, mode: 'test' }),
  };
  const service = new ConsultationsService(
    prisma as unknown as PrismaService,
    smsService as unknown as SmsService,
  );
  return { prisma, smsService, service };
}

describe('ConsultationsService.scheduleVisit', () => {
  it('schedules a visit with explicit queueNumber and custom clinicMessage and sends SMS', async () => {
    const { prisma, smsService, service } = createMocks();
    const scheduledAt = new Date('2026-12-10T13:00:00.000Z');

    prisma.consultationRequest.findFirst.mockResolvedValue({
      id: 'c-1',
      phone: '09123456789',
      trackingCode: 'DR-123456',
    });
    prisma.consultationRequest.update.mockResolvedValue({
      id: 'c-1',
      phone: '09123456789',
      trackingCode: 'DR-123456',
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
    expect(prisma.consultationRequest.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'c-1' },
        data: expect.objectContaining({
          scheduledAt,
          queueNumber: 12,
          clinicMessage: 'ساعت ۱۶:۳۰ در مطب حضور داشته باشید. نوبت شما ۱۲ است.',
          status: ConsultationStatus.CONFIRMED,
          handledById: 'admin-1',
        }),
      }),
    );
    expect(smsService.sendMessage).toHaveBeenCalledWith(
      '09123456789',
      expect.stringContaining('DR-123456'),
    );
    expect(result.queueNumber).toBe(12);
  });

  it('auto-assigns the next queueNumber for the Tehran day and builds a default clinicMessage', async () => {
    const { prisma, smsService, service } = createMocks();
    const scheduledAt = new Date('2026-12-10T13:00:00.000Z');

    prisma.consultationRequest.findFirst.mockResolvedValue({
      id: 'c-2',
      phone: '09120001122',
      trackingCode: 'DR-654321',
    });
    prisma.consultationRequest.aggregate.mockResolvedValue({
      _max: { queueNumber: 5 },
    });
    prisma.consultationRequest.update.mockImplementation(
      async (args: { data: Record<string, unknown> }) => ({
        id: 'c-2',
        phone: '09120001122',
        trackingCode: 'DR-654321',
        ...args.data,
      }),
    );

    const result = await service.scheduleVisit(
      'c-2',
      { scheduledAt, sendSms: false },
      'admin-1',
    );

    expect(prisma.consultationRequest.aggregate).toHaveBeenCalledTimes(1);
    expect(result.queueNumber).toBe(6);
    expect(result.clinicMessage).toContain('شماره نوبت شما: 6');
    expect(result.status).toBe(ConsultationStatus.CONFIRMED);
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
});
