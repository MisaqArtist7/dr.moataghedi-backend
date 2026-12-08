import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type {
  AdminUpdateUserInput,
  ListUsersQuery,
  UpdateProfileInput,
} from './users.schemas.js';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: ListUsersQuery) {
    const where: Prisma.UserWhereInput = {
      deletedAt: null,
      isActive: true,
      ...(query.role ? { role: query.role } : {}),
      ...(query.search
        ? {
            OR: [
              { phone: { contains: query.search } },
              {
                fullName: { contains: query.search, mode: 'insensitive' },
              },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.user.count({ where }),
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
    const user = await this.prisma.user.findFirst({
      where: { id, deletedAt: null },
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  async updateProfile(userId: string, data: UpdateProfileInput) {
    const existing = await this.findOne(userId);

    if (data.nationalCode !== undefined && existing.nationalCode) {
      throw new ForbiddenException(
        'کد ملی قبلاً ثبت شده و قابل تغییر نیست. برای ویرایش با پشتیبانی تماس بگیرید.',
      );
    }
    if (data.email !== undefined && existing.email) {
      throw new ForbiddenException(
        'ایمیل قبلاً ثبت شده و قابل تغییر نیست. برای ویرایش با پشتیبانی تماس بگیرید.',
      );
    }
    if (data.fullName !== undefined && existing.fullName) {
      throw new ForbiddenException(
        'نام و نام خانوادگی قبلاً ثبت شده و قابل تغییر نیست. برای ویرایش با پشتیبانی تماس بگیرید.',
      );
    }

    try {
      return await this.prisma.user.update({
        where: { id: userId },
        data,
      });
    } catch (error) {
      this.handlePrismaError(error);
    }
  }

  async adminUpdate(id: string, data: AdminUpdateUserInput) {
    await this.findOne(id);
    try {
      return await this.prisma.user.update({
        where: { id },
        data,
      });
    } catch (error) {
      this.handlePrismaError(error);
    }
  }

  async softDelete(id: string) {
    await this.findOne(id);
    await this.prisma.user.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        isActive: false,
      },
    });
    return { deleted: true };
  }

  private handlePrismaError(error: unknown): never {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw new ConflictException(
        'A user with the provided unique field already exists',
      );
    }
    throw error;
  }
}
