import {
  BadRequestException,
  Injectable,
  NotFoundException,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { randomInt } from 'node:crypto';
import {
  ConsultationStatus,
  ConsultationType,
  NotificationType,
  type Prisma,
} from '../generated/prisma/client.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { SmsService } from '../sms/sms.service.js';
import type {
  CreateConsultationInput,
  ListConsultationsQuery,
  ScheduleConsultationInput,
  UpdateConsultationStaffInput,
} from './consultations.schemas.js';

@Injectable()
export class ConsultationsService implements OnModuleInit, OnModuleDestroy {
  private autoCloseTimer: NodeJS.Timeout | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly smsService: SmsService,
    private readonly notificationsService: NotificationsService,
  ) {}

  onModuleInit() {
    void this.autoCloseExpiredConsultations().catch(() => undefined);
    this.autoCloseTimer = setInterval(
      () => {
        void this.autoCloseExpiredConsultations().catch(() => undefined);
      },
      15 * 60 * 1000,
    );
    this.autoCloseTimer.unref?.();
  }

  onModuleDestroy() {
    if (this.autoCloseTimer) {
      clearInterval(this.autoCloseTimer);
      this.autoCloseTimer = null;
    }
  }

  async autoCloseExpiredConsultations() {
    const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
    return this.prisma.consultationRequest.updateMany({
      where: {
        deletedAt: null,
        status: ConsultationStatus.COMPLETED,
        scheduledAt: { lte: cutoff },
      },
      data: {
        status: ConsultationStatus.CLOSED,
      },
    });
  }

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

  async findMyConsultations(userId: string, phone?: string) {
    await this.autoCloseExpiredConsultations();
    return this.prisma.consultationRequest.findMany({
      where: {
        deletedAt: null,
        OR: [{ userId }, ...(phone ? [{ phone }] : [])],
      },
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

  async cancelMyConsultation(id: string, userId: string, phone?: string) {
    const existing = await this.prisma.consultationRequest.findFirst({
      where: {
        id,
        deletedAt: null,
        OR: [{ userId }, ...(phone ? [{ phone }] : [])],
      },
    });

    if (!existing) {
      throw new NotFoundException('درخواست ویزیت یافت نشد.');
    }

    if (existing.status !== ConsultationStatus.PENDING) {
      throw new BadRequestException(
        'این نوبت توسط مطب بررسی شده و دیگر امکان لغو آن وجود ندارد.',
      );
    }

    await this.prisma.notification.deleteMany({
      where: { consultationId: existing.id },
    });

    return this.prisma.consultationRequest.update({
      where: { id: existing.id },
      data: { status: ConsultationStatus.CANCELLED },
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
    });
  }

  async getStats() {
    await this.autoCloseExpiredConsultations();
    const rows = await this.prisma.consultationRequest.groupBy({
      by: ['type', 'status'],
      where: { deletedAt: null },
      _count: { _all: true },
    });

    const emptyBucket = () => ({
      total: 0,
      pending: 0,
      confirmed: 0,
      completed: 0,
      cancelled: 0,
      closed: 0,
    });

    const inPerson = emptyBucket();
    const online = emptyBucket();

    for (const row of rows) {
      const bucket =
        row.type === ConsultationType.IN_PERSON ? inPerson : online;
      const count = row._count._all;
      bucket.total += count;

      switch (row.status) {
        case ConsultationStatus.PENDING:
          bucket.pending += count;
          break;
        case ConsultationStatus.CONFIRMED:
          bucket.confirmed += count;
          break;
        case ConsultationStatus.COMPLETED:
          bucket.completed += count;
          break;
        case ConsultationStatus.CANCELLED:
          bucket.cancelled += count;
          break;
        case ConsultationStatus.CLOSED:
          bucket.closed += count;
          break;
      }
    }

    return { inPerson, online };
  }

  async findAll(query: ListConsultationsQuery) {
    await this.autoCloseExpiredConsultations();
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
    const existing = await this.findOne(id);
    if (
      existing.status === ConsultationStatus.CANCELLED ||
      existing.status === ConsultationStatus.CLOSED
    ) {
      throw new BadRequestException(
        'این نوبت لغو یا بسته شده است و امکان تعیین تاریخ برای آن وجود ندارد.',
      );
    }

    const queueNumber = data.queueNumber ?? null;

    const formattedDate = this.formatTehranDate(data.scheduledAt);
    const isInPerson = existing.type === ConsultationType.IN_PERSON;
    const defaultClinicMessage = isInPerson
      ? `لطفاً در تاریخ ${formattedDate} بین ساعت ۱۲ تا ۱ در مطب حضور داشته باشید.`
      : `نوبت ویزیت آنلاین شما برای تاریخ ${formattedDate} ثبت و تایید شد. لطفاً بین ساعت ۱۲ تا ۱ در دسترس باشید.`;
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
        status: ConsultationStatus.COMPLETED,
        handledById: staffUserId,
      },
      include: {
        attachments: true,
        handledBy: { select: { id: true, fullName: true, phone: true } },
      },
    });

    const targetUserId = await this.resolvePatientUserId(
      updated.userId,
      updated.phone,
    );
    if (targetUserId) {
      await this.notificationsService.create({
        userId: targetUserId,
        type: NotificationType.VISIT_SCHEDULED,
        title: isInPerson ? 'تعیین زمان ویزیت حضوری' : 'تعیین زمان ویزیت آنلاین',
        body: clinicMessage ?? defaultClinicMessage,
        consultationId: updated.id,
        metadata: {
          trackingCode: updated.trackingCode,
          consultationType: updated.type,
          scheduledAt: updated.scheduledAt?.toISOString() ?? null,
          queueNumber,
        },
      });
    }

    if (data.sendSms) {
      const smsText = clinicMessage
        ? `نوبت ویزیت شما تایید شد. ${clinicMessage} (کد پیگیری: ${updated.trackingCode})`
        : `نوبت ویزیت شما برای تاریخ ${formattedDate} تایید شد. لطفاً بین ساعت ۱۲ تا ۱ در مطب حضور داشته باشید. (کد پیگیری: ${updated.trackingCode})`;
      await this.smsService.sendMessage(updated.phone, smsText);
    }

    return updated;
  }

  private isEligibleToClose(existing: {
    status: ConsultationStatus;
    scheduledAt: Date | null;
  }): boolean {
    if (existing.status === ConsultationStatus.CANCELLED) {
      return true;
    }
    if (
      existing.status === ConsultationStatus.COMPLETED &&
      existing.scheduledAt
    ) {
      const oneDayMs = 24 * 60 * 60 * 1000;
      return Date.now() >= existing.scheduledAt.getTime() + oneDayMs;
    }
    return false;
  }

  async updateByStaff(
    id: string,
    data: UpdateConsultationStaffInput,
    staffUserId: string,
  ) {
    const existing = await this.findOne(id);

    if (existing.status === ConsultationStatus.CLOSED) {
      throw new BadRequestException(
        'این ویزیت بسته شده است و دیگر قابل تغییر وضعیت نیست؛ فقط می‌توانید آن را حذف کنید.',
      );
    }

    if (data.status === ConsultationStatus.CLOSED) {
      if (!this.isEligibleToClose(existing)) {
        throw new BadRequestException(
          'بستن ویزیت فقط برای نوبت‌های لغو شده یا پس از گذشت یک روز از تاریخ نوبت امکان‌پذیر است.',
        );
      }
      return this.prisma.consultationRequest.update({
        where: { id },
        data: {
          status: ConsultationStatus.CLOSED,
          handledById: staffUserId,
        },
        include: { attachments: true },
      });
    }

    if (existing.status === ConsultationStatus.CANCELLED) {
      throw new BadRequestException(
        'نوبت لغو شده قابل تغییر وضعیت نیست؛ فقط می‌توانید آن را ببندید.',
      );
    }

    if (
      data.status === ConsultationStatus.COMPLETED &&
      !existing.scheduledAt &&
      !data.scheduledAt
    ) {
      throw new BadRequestException(
        'برای تغییر وضعیت به «انجام شده»، ابتدا باید تاریخ ویزیت را تعیین کنید.',
      );
    }

    const shouldClearSchedule =
      data.status === ConsultationStatus.PENDING ||
      data.status === ConsultationStatus.CONFIRMED ||
      data.status === ConsultationStatus.CANCELLED;

    if (shouldClearSchedule) {
      await this.prisma.notification.deleteMany({
        where: { consultationId: id },
      });
    }

    return this.prisma.consultationRequest.update({
      where: { id },
      data: {
        ...data,
        ...(shouldClearSchedule
          ? {
              scheduledAt: null,
              queueNumber: null,
              clinicMessage: null,
            }
          : {}),
        handledById: staffUserId,
      },
      include: { attachments: true },
    });
  }

  async softDelete(id: string) {
    const existing = await this.findOne(id);
    if (existing.status !== ConsultationStatus.CLOSED) {
      throw new BadRequestException(
        'فقط ویزیت‌های «بسته شده» قابل حذف هستند. ابتدا ویزیت را ببندید.',
      );
    }
    await this.prisma.notification.deleteMany({
      where: { consultationId: id },
    });
    await this.prisma.consultationRequest.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    return { deleted: true };
  }

  private async resolvePatientUserId(
    userId: string | null,
    phone: string,
  ): Promise<string | null> {
    if (userId) {
      return userId;
    }
    const user = await this.prisma.user.findFirst({
      where: { phone, deletedAt: null },
      select: { id: true },
    });
    return user?.id ?? null;
  }

  private async getNextQueueNumberForDate(
    scheduledAt: Date,
    excludeId: string,
    type: ConsultationType,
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
        type,
        scheduledAt: { gte: start, lte: end },
      },
      _max: { queueNumber: true },
    });

    return (aggregate._max.queueNumber ?? 0) + 1;
  }

  private formatTehranDate(date: Date): string {
    return new Intl.DateTimeFormat('fa-IR', {
      timeZone: 'Asia/Tehran',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }).format(date);
  }
}
