import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import type { User } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { SmsService } from '../sms/sms.service.js';

const OTP_COOLDOWN_SECONDS = 60;
const MAX_OTP_ATTEMPTS = 5;

export interface RequestMetadata {
  ipAddress?: string;
  userAgent?: string;
}

@Injectable()
export class AuthService {
  private readonly accessSecret: string;
  private readonly refreshSecret: string;
  private readonly otpTtlMinutes: number;
  private readonly refreshTtlDays: number;
  private readonly isTestSms: boolean;
  private readonly isProduction: boolean;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly smsService: SmsService,
    config: ConfigService,
  ) {
    this.accessSecret = config.getOrThrow<string>('JWT_ACCESS_SECRET');
    this.refreshSecret = config.get<string>(
      'JWT_REFRESH_SECRET',
      this.accessSecret,
    );
    this.otpTtlMinutes = Number(config.get<string>('OTP_TTL_MINUTES', '2'));
    this.refreshTtlDays = Number(
      config.get<string>('JWT_REFRESH_TTL_DAYS', '30'),
    );
    this.isTestSms = config.get<string>('SMS_MODE', 'test') === 'test';
    this.isProduction = config.get<string>('NODE_ENV') === 'production';
  }

  async requestOtp(phone: string, meta: RequestMetadata = {}) {
    const cooldownSince = new Date(Date.now() - OTP_COOLDOWN_SECONDS * 1000);
    const recentOtp = await this.prisma.otpCode.findFirst({
      where: {
        phone,
        createdAt: { gte: cooldownSince },
        consumedAt: null,
      },
      orderBy: { createdAt: 'desc' },
    });

    if (recentOtp) {
      const retryAfterSeconds = Math.ceil(
        (recentOtp.createdAt.getTime() +
          OTP_COOLDOWN_SECONDS * 1000 -
          Date.now()) /
          1000,
      );
      throw new HttpException(
        `Please wait ${retryAfterSeconds} seconds before requesting another OTP`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const code = String(randomInt(100000, 1000000));
    const expiresAt = new Date(Date.now() + this.otpTtlMinutes * 60 * 1000);

    await this.prisma.otpCode.create({
      data: {
        phone,
        codeHash: this.hashValue(`${phone}:${code}`),
        expiresAt,
        ipAddress: meta.ipAddress,
      },
    });

    await this.smsService.sendOtp(phone, code);

    return {
      phone,
      expiresInSeconds: this.otpTtlMinutes * 60,
      ...(this.isTestSms && !this.isProduction ? { devOtp: code } : {}),
    };
  }

  async verifyOtp(
    phone: string,
    code: string,
    fullName?: string,
    meta: RequestMetadata = {},
  ) {
    const otpRecord = await this.prisma.otpCode.findFirst({
      where: {
        phone,
        consumedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!otpRecord) {
      throw new UnauthorizedException('Invalid or expired OTP code');
    }

    if (otpRecord.attempts >= MAX_OTP_ATTEMPTS) {
      throw new BadRequestException(
        'Too many invalid attempts. Please request a new OTP code',
      );
    }

    const expectedHash = this.hashValue(`${phone}:${code}`);
    const isValid = this.safeCompare(otpRecord.codeHash, expectedHash);

    if (!isValid) {
      await this.prisma.otpCode.update({
        where: { id: otpRecord.id },
        data: { attempts: { increment: 1 } },
      });
      throw new UnauthorizedException('Invalid or expired OTP code');
    }

    await this.prisma.otpCode.update({
      where: { id: otpRecord.id },
      data: { consumedAt: new Date() },
    });

    const existingUser = await this.prisma.user.findUnique({
      where: { phone },
    });

    if (existingUser && (!existingUser.isActive || existingUser.deletedAt)) {
      throw new ForbiddenException('Your account has been disabled');
    }

    const now = new Date();
    const user = existingUser
      ? await this.prisma.user.update({
          where: { id: existingUser.id },
          data: {
            isPhoneVerified: true,
            lastLoginAt: now,
            ...(fullName && !existingUser.fullName ? { fullName } : {}),
          },
        })
      : await this.prisma.user.create({
          data: {
            phone,
            fullName: fullName ?? null,
            isPhoneVerified: true,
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
