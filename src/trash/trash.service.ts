import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class TrashService {
  constructor(private readonly prisma: PrismaService) {}

  async listAll() {
    const [tickets, consultations, users] = await Promise.all([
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
      this.prisma.user.findMany({
        where: {
          OR: [{ isActive: false }, { deletedAt: { not: null } }],
        },
        select: {
          id: true,
          phone: true,
          fullName: true,
          role: true,
          isActive: true,
          createdAt: true,
          updatedAt: true,
          deletedAt: true,
        },
        orderBy: { updatedAt: 'desc' },
      }),
    ]);

    return {
      tickets,
      consultations,
      users,
      counts: {
        tickets: tickets.length,
        consultations: consultations.length,
        users: users.length,
        total: tickets.length + consultations.length + users.length,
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

  async restoreUser(id: string) {
    const existing = await this.prisma.user.findFirst({
      where: {
        id,
        OR: [{ isActive: false }, { deletedAt: { not: null } }],
      },
    });
    if (!existing) {
      throw new NotFoundException('کاربر مسدود یا حذف‌شده یافت نشد.');
    }
    return this.prisma.user.update({
      where: { id },
      data: { isActive: true, deletedAt: null },
    });
  }

  async permanentDeleteUser(id: string, actorId: string) {
    if (id === actorId) {
      throw new BadRequestException('امکان حذف حساب کاربری خودتان وجود ندارد.');
    }
    const existing = await this.prisma.user.findFirst({
      where: {
        id,
        OR: [{ isActive: false }, { deletedAt: { not: null } }],
      },
    });
    if (!existing) {
      throw new NotFoundException('کاربر مسدود یا حذف‌شده یافت نشد.');
    }
    await this.prisma.user.delete({ where: { id } });
    return { deleted: true };
  }
}
