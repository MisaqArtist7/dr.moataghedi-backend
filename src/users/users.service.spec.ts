import { ForbiddenException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import { UsersService } from './users.service.js';

function createMocks() {
  const prisma = {
    user: {
      findFirst: vi.fn(),
      update: vi.fn(),
    },
  };
  const service = new UsersService(prisma as unknown as PrismaService);
  return { prisma, service };
}

describe('UsersService.updateProfile', () => {
  it('allows setting nationalCode and email when previously null', async () => {
    const { prisma, service } = createMocks();
    prisma.user.findFirst.mockResolvedValue({
      id: 'u-1',
      phone: '09123456789',
      fullName: 'علی رضایی',
      nationalCode: null,
      email: null,
      deletedAt: null,
    });
    prisma.user.update.mockResolvedValue({
      id: 'u-1',
      phone: '09123456789',
      fullName: 'علی رضایی',
      nationalCode: '0012345678',
      email: 'ali@example.com',
    });

    const result = await service.updateProfile('u-1', {
      nationalCode: '0012345678',
      email: 'ali@example.com',
    });

    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: 'u-1' },
      data: {
        nationalCode: '0012345678',
        email: 'ali@example.com',
      },
    });
    expect(result.nationalCode).toBe('0012345678');
    expect(result.email).toBe('ali@example.com');
  });

  it('throws ForbiddenException when overwriting an already-set nationalCode', async () => {
    const { prisma, service } = createMocks();
    prisma.user.findFirst.mockResolvedValue({
      id: 'u-1',
      fullName: 'علی رضایی',
      nationalCode: '0012345678',
      email: null,
      deletedAt: null,
    });

    await expect(
      service.updateProfile('u-1', { nationalCode: '0099887766' }),
    ).rejects.toThrow(ForbiddenException);
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('throws ForbiddenException when overwriting an already-set email', async () => {
    const { prisma, service } = createMocks();
    prisma.user.findFirst.mockResolvedValue({
      id: 'u-1',
      fullName: 'علی رضایی',
      nationalCode: null,
      email: 'ali@example.com',
      deletedAt: null,
    });

    await expect(
      service.updateProfile('u-1', { email: 'new@example.com' }),
    ).rejects.toThrow(ForbiddenException);
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('throws ForbiddenException when overwriting an already-set fullName', async () => {
    const { prisma, service } = createMocks();
    prisma.user.findFirst.mockResolvedValue({
      id: 'u-1',
      fullName: 'علی رضایی',
      nationalCode: null,
      email: null,
      deletedAt: null,
    });

    await expect(
      service.updateProfile('u-1', { fullName: 'نام جدید' }),
    ).rejects.toThrow(ForbiddenException);
    expect(prisma.user.update).not.toHaveBeenCalled();
  });
});
