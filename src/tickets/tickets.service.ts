import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomInt } from 'node:crypto';
import {
  NotificationType,
  TicketStatus,
  UserRole,
  type Prisma,
} from '../generated/prisma/client.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { SmsService } from '../sms/sms.service.js';
import type {
  CreateTicketInput,
  ListTicketsQuery,
} from './tickets.schemas.js';

const MESSAGE_INCLUDE = {
  sender: {
    select: {
      id: true,
      fullName: true,
      role: true,
    },
  },
} as const;

@Injectable()
export class TicketsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly smsService: SmsService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async createTicket(userId: string, data: CreateTicketInput) {
    const ticketCode = `TK-${randomInt(100000, 1000000)}`;

    return this.prisma.supportTicket.create({
      data: {
        ticketCode,
        userId,
        subject: data.subject,
        status: TicketStatus.OPEN,
        messages: {
          create: {
            senderId: userId,
            isFromStaff: false,
            body: data.message,
          },
        },
      },
      include: {
        messages: {
          orderBy: { createdAt: 'asc' },
          include: MESSAGE_INCLUDE,
        },
      },
    });
  }

  async listMyTickets(userId: string, query: ListTicketsQuery) {
    const where: Prisma.SupportTicketWhereInput = {
      userId,
      deletedAt: null,
      ...(query.status ? { status: query.status } : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.supportTicket.findMany({
        where,
        include: {
          _count: { select: { messages: true } },
          messages: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            include: MESSAGE_INCLUDE,
          },
        },
        orderBy: { lastMessageAt: 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.supportTicket.count({ where }),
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

  async getMyTicket(userId: string, ticketId: string) {
    const ticket = await this.prisma.supportTicket.findFirst({
      where: { id: ticketId, userId, deletedAt: null },
      include: {
        assignedTo: { select: { id: true, fullName: true } },
        messages: {
          orderBy: { createdAt: 'asc' },
          include: MESSAGE_INCLUDE,
        },
      },
    });

    if (!ticket) {
      throw new NotFoundException('Ticket not found');
    }

    return ticket;
  }

  async replyAsUser(userId: string, ticketId: string, message: string) {
    const existing = await this.prisma.supportTicket.findFirst({
      where: { id: ticketId, userId, deletedAt: null },
    });

    if (!existing) {
      throw new NotFoundException('Ticket not found');
    }

    const now = new Date();
    const [createdMessage] = await this.prisma.$transaction([
      this.prisma.ticketMessage.create({
        data: {
          ticketId,
          senderId: userId,
          isFromStaff: false,
          body: message,
        },
        include: MESSAGE_INCLUDE,
      }),
      this.prisma.supportTicket.update({
        where: { id: ticketId },
        data: {
          status: TicketStatus.OPEN,
          lastMessageAt: now,
        },
      }),
    ]);

    return createdMessage;
  }

  async closeMyTicket(userId: string, ticketId: string) {
    const existing = await this.prisma.supportTicket.findFirst({
      where: { id: ticketId, userId, deletedAt: null },
    });

    if (!existing) {
      throw new NotFoundException('Ticket not found');
    }

    const updated = await this.prisma.supportTicket.update({
      where: { id: ticketId },
      data: { status: TicketStatus.CLOSED },
    });

    if (existing.status !== TicketStatus.CLOSED) {
      const staffUsers = await this.prisma.user.findMany({
        where: {
          role: { in: [UserRole.SUPER_ADMIN, UserRole.SECRETARY] },
          isActive: true,
          deletedAt: null,
        },
        select: { id: true },
      });

      await Promise.all(
        staffUsers.map((staff) =>
          this.notificationsService.create({
            userId: staff.id,
            type: NotificationType.GENERAL,
            title: 'بسته شدن تیکت توسط مراجع',
            body: `تیکت «${existing.subject}» (${existing.ticketCode}) توسط مراجع بسته شد.`,
            metadata: {
              ticketId: existing.id,
              ticketCode: existing.ticketCode,
              action: 'TICKET_CLOSED',
            },
          }),
        ),
      );
    }

    return updated;
  }

  async listAllTickets(query: ListTicketsQuery) {
    const where: Prisma.SupportTicketWhereInput = {
      deletedAt: null,
      ...(query.status ? { status: query.status } : {}),
      ...(query.search
        ? {
            OR: [
              { subject: { contains: query.search, mode: 'insensitive' } },
              { ticketCode: { contains: query.search, mode: 'insensitive' } },
              { user: { phone: { contains: query.search } } },
              {
                user: {
                  fullName: { contains: query.search, mode: 'insensitive' },
                },
              },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.supportTicket.findMany({
        where,
        include: {
          user: { select: { id: true, fullName: true, phone: true } },
          assignedTo: { select: { id: true, fullName: true } },
          _count: { select: { messages: true } },
          messages: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            include: MESSAGE_INCLUDE,
          },
        },
        orderBy: { lastMessageAt: 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.supportTicket.count({ where }),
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

  async getTicketForStaff(ticketId: string) {
    const ticket = await this.prisma.supportTicket.findFirst({
      where: { id: ticketId, deletedAt: null },
      include: {
        user: { select: { id: true, fullName: true, phone: true } },
        assignedTo: { select: { id: true, fullName: true } },
        messages: {
          orderBy: { createdAt: 'asc' },
          include: MESSAGE_INCLUDE,
        },
      },
    });

    if (!ticket) {
      throw new NotFoundException('Ticket not found');
    }

    return ticket;
  }

  async replyAsStaff(staffUserId: string, ticketId: string, message: string) {
    const existing = await this.prisma.supportTicket.findFirst({
      where: { id: ticketId, deletedAt: null },
      include: { user: { select: { phone: true } } },
    });

    if (!existing) {
      throw new NotFoundException('Ticket not found');
    }

    const now = new Date();
    const [createdMessage] = await this.prisma.$transaction([
      this.prisma.ticketMessage.create({
        data: {
          ticketId,
          senderId: staffUserId,
          isFromStaff: true,
          body: message,
        },
        include: MESSAGE_INCLUDE,
      }),
      this.prisma.supportTicket.update({
        where: { id: ticketId },
        data: {
          status: TicketStatus.ANSWERED,
          assignedToId: staffUserId,
          lastMessageAt: now,
        },
      }),
    ]);

    await this.smsService.sendMessage(
      existing.user.phone,
      `پاسخ جدید برای تیکت ${existing.ticketCode} ثبت شد. لطفاً پنل کاربری خود را بررسی کنید.`,
    );

    return createdMessage;
  }

  async updateStatus(
    staffUserId: string,
    ticketId: string,
    status: TicketStatus,
  ) {
    const existing = await this.prisma.supportTicket.findFirst({
      where: { id: ticketId, deletedAt: null },
    });

    if (!existing) {
      throw new NotFoundException('Ticket not found');
    }

    const updated = await this.prisma.supportTicket.update({
      where: { id: ticketId },
      data: {
        status,
        assignedToId: staffUserId,
      },
    });

    if (
      status === TicketStatus.CLOSED &&
      existing.status !== TicketStatus.CLOSED
    ) {
      await this.notificationsService.create({
        userId: existing.userId,
        type: NotificationType.GENERAL,
        title: 'تیکت شما بسته شد',
        body: `تیکت «${existing.subject}» (${existing.ticketCode}) توسط تیم مطب بررسی و بسته شد.`,
        metadata: {
          ticketId: existing.id,
          ticketCode: existing.ticketCode,
          action: 'TICKET_CLOSED',
        },
      });
    }

    return updated;
  }

  async softDeleteTicket(ticketId: string) {
    const existing = await this.prisma.supportTicket.findFirst({
      where: { id: ticketId, deletedAt: null },
    });

    if (!existing) {
      throw new NotFoundException('Ticket not found');
    }

    if (existing.status !== TicketStatus.CLOSED) {
      throw new BadRequestException(
        'فقط تیکت‌های بسته‌شده قابل انتقال به سطل زباله هستند.',
      );
    }

    await this.prisma.supportTicket.update({
      where: { id: ticketId },
      data: { deletedAt: new Date() },
    });

    return { deleted: true };
  }
}
