import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { UserRole, type User } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

export interface RequestMetadata {
  ipAddress?: string;
  userAgent?: string;
}

@Injectable()
export class AuthService {
  private readonly accessSecret: string;
  private readonly refreshSecret: string;
  private readonly refreshTtlDays: number;
  private readonly adminUsername: string;
  private readonly adminPassword: string;
  private readonly adminPhone: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    config: ConfigService,
  ) {
    this.accessSecret = config.getOrThrow<string>('JWT_ACCESS_SECRET');
    this.refreshSecret = config.get<string>(
      'JWT_REFRESH_SECRET',
      this.accessSecret,
    );
    this.refreshTtlDays = Number(
      config.get<string>('JWT_REFRESH_TTL_DAYS', '30'),
    );
    this.adminUsername = config.get<string>('ADMIN_USERNAME', 'motaghedi');
    this.adminPassword = config.get<string>('ADMIN_PASSWORD', 'bBHbeRp6s_,f');
    this.adminPhone = config.get<string>('ADMIN_PHONE', '09124544150');
  }

  async adminLogin(
    username: string,
    password: string,
    meta: RequestMetadata = {},
  ) {
    const isUsernameValid = this.safeCompare(
      this.hashValue(username),
      this.hashValue(this.adminUsername),
    );
    const isPasswordValid = this.safeCompare(
      this.hashValue(password),
      this.hashValue(this.adminPassword),
    );

    if (!isUsernameValid || !isPasswordValid) {
      throw new UnauthorizedException('نام کاربری یا رمز عبور اشتباه است.');
    }

    const now = new Date();
    const existingAdmin = await this.prisma.user.findFirst({
      where: {
        role: UserRole.SUPER_ADMIN,
        isActive: true,
        deletedAt: null,
      },
      orderBy: { createdAt: 'asc' },
    });

    const user = existingAdmin
      ? await this.prisma.user.update({
          where: { id: existingAdmin.id },
          data: { lastLoginAt: now },
        })
      : await this.prisma.user.upsert({
          where: { phone: this.adminPhone },
          update: {
            role: UserRole.SUPER_ADMIN,
            isActive: true,
            isPhoneVerified: true,
            deletedAt: null,
            lastLoginAt: now,
          },
          create: {
            phone: this.adminPhone,
            fullName: 'مدیر سیستم',
            role: UserRole.SUPER_ADMIN,
            isPhoneVerified: true,
            isActive: true,
            lastLoginAt: now,
          },
        });

    const tokens = await this.issueTokens(user, meta);
    return {
      user,
      ...tokens,
    };
  }

  async refresh(refreshToken: string, meta: RequestMetadata = {}) {
    const tokenHash = this.hashValue(refreshToken, this.refreshSecret);
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (
      !stored ||
      stored.revokedAt ||
      stored.expiresAt <= new Date() ||
      !stored.user.isActive ||
      stored.user.deletedAt
    ) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    await this.prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    });

    const tokens = await this.issueTokens(stored.user, meta);
    return {
      user: stored.user,
      ...tokens,
    };
  }

  async logout(refreshToken: string): Promise<{ loggedOut: boolean }> {
    const tokenHash = this.hashValue(refreshToken, this.refreshSecret);
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return { loggedOut: true };
  }

  private async issueTokens(user: User, meta: RequestMetadata) {
    const accessToken = await this.jwtService.signAsync({
      sub: user.id,
      phone: user.phone,
      role: user.role,
    });

    const rawRefreshToken = randomBytes(48).toString('hex');
    const expiresAt = new Date(
      Date.now() + this.refreshTtlDays * 24 * 60 * 60 * 1000,
    );

    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: this.hashValue(rawRefreshToken, this.refreshSecret),
        userAgent: meta.userAgent,
        ipAddress: meta.ipAddress,
        expiresAt,
      },
    });

    return {
      accessToken,
      refreshToken: rawRefreshToken,
    };
  }

  private hashValue(value: string, secret = this.accessSecret): string {
    return createHmac('sha256', secret).update(value).digest('hex');
  }

  private safeCompare(a: string, b: string): boolean {
    const bufA = Buffer.from(a);
    const bufB = Buffer.from(b);
    return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
  }
}
