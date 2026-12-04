import { Injectable, NotFoundException } from '@nestjs/common';
import { randomInt } from 'node:crypto';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { SmsService } from '../sms/sms.service.js';
import type {
  CreateConsultationInput,
  ListConsultationsQuery,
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
        patientNote: true,
        status: true,
        attachments: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findAll(query: ListConsultationsQuery) {
    const where: Prisma.ConsultationRequestWhereInput = {
      deletedAt: null,
      ...(query.status ? { status: query.status } : {}),
      ...(query.type ? { type: query.type } : {}),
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
}
