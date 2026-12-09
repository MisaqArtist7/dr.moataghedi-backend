import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class TrashService {
  constructor(private readonly prisma: PrismaService) {}

  async listAll() {
    const [tickets, consultations] = await Promise.all([
      this.prisma.supportTicket.findMany({
        where: { deletedAt: { not: null } },
        include: {
          user: { select: { id: true, fullName: true, phone: true } },
          _count: { select: { messages: true } },
        },
        orderBy: { deletedAt: 'desc' },
      }),
      this.prisma.consultationRequest.findMany({
        where: { deletedAt: { not: null } },
        select: {
          id: true,
          trackingCode: true,
          fullName: true,
          phone: true,
          city: true,
          type: true,
          status: true,
          patientNote: true,
          scheduledAt: true,
          queueNumber: true,
          createdAt: true,
          deletedAt: true,
        },
        orderBy: { deletedAt: 'desc' },
      }),
    ]);

    return {
      tickets,
      consultations,
      counts: {
        tickets: tickets.length,
        consultations: consultations.length,
        total: tickets.length + consultations.length,
      },
    };
  }

  async restoreTicket(id: string) {
    const existing = await this.prisma.supportTicket.findFirst({
      where: { id, deletedAt: { not: null } },
    });
    if (!existing) {
      throw new NotFoundException('تیکت حذف‌شده یافت نشد.');
    }
    return this.prisma.supportTicket.update({
      where: { id },
      data: { deletedAt: null },
    });
  }

  async permanentDeleteTicket(id: string) {
    const existing = await this.prisma.supportTicket.findFirst({
      where: { id, deletedAt: { not: null } },
    });
    if (!existing) {
      throw new NotFoundException('تیکت حذف‌شده یافت نشد.');
    }
    await this.prisma.supportTicket.delete({ where: { id } });
    return { deleted: true };
  }

  async restoreConsultation(id: string) {
    const existing = await this.prisma.consultationRequest.findFirst({
      where: { id, deletedAt: { not: null } },
    });
    if (!existing) {
      throw new NotFoundException('نوبت حذف‌شده یافت نشد.');
    }
    return this.prisma.consultationRequest.update({
      where: { id },
      data: { deletedAt: null },
    });
  }

  async permanentDeleteConsultation(id: string) {
    const existing = await this.prisma.consultationRequest.findFirst({
      where: { id, deletedAt: { not: null } },
    });
    if (!existing) {
      throw new NotFoundException('نوبت حذف‌شده یافت نشد.');
    }
    await this.prisma.consultationRequest.delete({ where: { id } });
    return { deleted: true };
  }
}
