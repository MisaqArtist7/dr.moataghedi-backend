import { Injectable, NotFoundException } from '@nestjs/common';
import { randomInt } from 'node:crypto';
import { ConsultationStatus, type Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { SmsService } from '../sms/sms.service.js';
import type {
  CreateConsultationInput,
  ListConsultationsQuery,
  ScheduleConsultationInput,
  UpdateConsultationStaffInput,
} from './consultations.schemas.js';

@Injectable()
export class ConsultationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly smsService: SmsService,
  ) {}

  async create(data: CreateConsultationInput, userId?: string) {
    const { attachments, ...fields } = data;
    const trackingCode = `DR-${randomInt(100000, 1000000)}`;

    const consultation = await this.prisma.consultationRequest.create({
      data: {
        ...fields,
        trackingCode,
        userId: userId ?? null,
        ...(attachments && attachments.length > 0
          ? {
              attachments: {
                create: attachments.map((att) => ({
                  fileUrl: att.fileUrl,
                  angle: att.angle,
                  label: att.label,
                })),
              },
            }
          : {}),
      },
      include: { attachments: true },
    });

    await this.smsService.sendMessage(
      consultation.phone,
      `درخواست مشاوره شما ثبت شد. کد پیگیری: ${consultation.trackingCode}`,
    );

    const { staffNote: _staffNote, ...publicResult } = consultation;
    return publicResult;
  }

  async trackByCode(trackingCode: string) {
    const record = await this.prisma.consultationRequest.findFirst({
      where: { trackingCode, deletedAt: null },
      select: {
        id: true,
        trackingCode: true,
        fullName: true,
        type: true,
        status: true,
        preferredDate: true,
        scheduledAt: true,
        queueNumber: true,
        clinicMessage: true,
        createdAt: true,
      },
    });
    if (!record) {
      throw new NotFoundException('Consultation request not found');
    }
    return record;
  }

  findMyConsultations(userId: string) {
    return this.prisma.consultationRequest.findMany({
      where: { userId, deletedAt: null },
      select: {
        id: true,
        trackingCode: true,
        fullName: true,
        phone: true,
        age: true,
        city: true,
        type: true,
        noseType: true,
        hasPreviousSurgery: true,
        hasBreathingIssue: true,
        preferredDate: true,
        scheduledAt: true,
        queueNumber: true,
        clinicMessage: true,
        patientNote: true,
        status: true,
        attachments: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findAll(query: ListConsultationsQuery) {
    const scheduledDateRange = query.scheduledDate
      ? {
          gte: new Date(`${query.scheduledDate}T00:00:00+03:30`),
          lte: new Date(`${query.scheduledDate}T23:59:59.999+03:30`),
        }
      : undefined;

    const where: Prisma.ConsultationRequestWhereInput = {
      deletedAt: null,
      ...(query.status ? { status: query.status } : {}),
      ...(query.type ? { type: query.type } : {}),
      ...(scheduledDateRange ? { scheduledAt: scheduledDateRange } : {}),
      ...(query.search
        ? {
            OR: [
              { fullName: { contains: query.search, mode: 'insensitive' } },
              { phone: { contains: query.search } },
              {
                trackingCode: {
                  contains: query.search,
                  mode: 'insensitive',
                },
              },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.consultationRequest.findMany({
        where,
        include: {
          attachments: true,
          handledBy: { select: { id: true, fullName: true, phone: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.consultationRequest.count({ where }),
    ]);

    return {
      data: items,
      meta: {
        total,
        page: query.page,
        limit: query.limit,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  async findOne(id: string) {
    const record = await this.prisma.consultationRequest.findFirst({
      where: { id, deletedAt: null },
      include: {
        attachments: true,
        user: { select: { id: true, fullName: true, phone: true } },
        handledBy: { select: { id: true, fullName: true, phone: true } },
      },
    });
    if (!record) {
      throw new NotFoundException('Consultation request not found');
    }
    return record;
  }

  async scheduleVisit(
    id: string,
    data: ScheduleConsultationInput,
    staffUserId: string,
  ) {
    await this.findOne(id);

    const queueNumber =
      data.queueNumber ??
      (await this.getNextQueueNumberForDate(data.scheduledAt, id));

    const formattedDateTime = this.formatTehranDateTime(data.scheduledAt);
    const defaultClinicMessage = `لطفاً در تاریخ و ساعت ${formattedDateTime} در مطب حضور داشته باشید. شماره نوبت شما: ${queueNumber}`;
    const clinicMessage =
      data.clinicMessage !== undefined
        ? data.clinicMessage
        : defaultClinicMessage;

    const updated = await this.prisma.consultationRequest.update({
      where: { id },
      data: {
        scheduledAt: data.scheduledAt,
        queueNumber,
        clinicMessage,
        ...(data.staffNote !== undefined ? { staffNote: data.staffNote } : {}),
        status: ConsultationStatus.CONFIRMED,
        handledById: staffUserId,
      },
      include: {
        attachments: true,
        handledBy: { select: { id: true, fullName: true, phone: true } },
      },
    });

    if (data.sendSms) {
      const smsText = clinicMessage
        ? `نوبت ویزیت شما تایید شد. ${clinicMessage} (کد پیگیری: ${updated.trackingCode})`
        : `نوبت ویزیت شما برای ${formattedDateTime} تایید شد. شماره نوبت شما: ${queueNumber} (کد پیگیری: ${updated.trackingCode})`;
      await this.smsService.sendMessage(updated.phone, smsText);
    }

    return updated;
  }

  async updateByStaff(
    id: string,
    data: UpdateConsultationStaffInput,
    staffUserId: string,
  ) {
    await this.findOne(id);
    return this.prisma.consultationRequest.update({
      where: { id },
      data: {
        ...data,
        handledById: staffUserId,
      },
      include: { attachments: true },
    });
  }

  async softDelete(id: string) {
    await this.findOne(id);
    await this.prisma.consultationRequest.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    return { deleted: true };
  }

  private async getNextQueueNumberForDate(
    scheduledAt: Date,
    excludeId: string,
  ): Promise<number> {
    const tehranDateStr = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Tehran',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(scheduledAt);

    const start = new Date(`${tehranDateStr}T00:00:00+03:30`);
    const end = new Date(`${tehranDateStr}T23:59:59.999+03:30`);

    const aggregate = await this.prisma.consultationRequest.aggregate({
      where: {
        deletedAt: null,
        id: { not: excludeId },
        scheduledAt: { gte: start, lte: end },
      },
      _max: { queueNumber: true },
    });

    return (aggregate._max.queueNumber ?? 0) + 1;
  }

  private formatTehranDateTime(date: Date): string {
    return new Intl.DateTimeFormat('fa-IR', {
      timeZone: 'Asia/Tehran',
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(date);
  }
}
