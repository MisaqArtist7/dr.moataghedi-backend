import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Ip,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { CookieOptions, Request, Response } from 'express';
import { ResponseMessage } from '../common/decorators/response-message.decorator.js';
import type { User } from '../generated/prisma/client.js';
import {
  requestOtpSchema,
  verifyOtpSchema,
  type RequestOtpInput,
  type VerifyOtpInput,
} from './auth.schemas.js';
import { AuthService } from './auth.service.js';
import { CurrentUser } from './decorators/current-user.decorator.js';
import { Public } from './decorators/public.decorator.js';
import {
  ACCESS_TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE,
} from './guards/jwt-auth.guard.js';

const ACCESS_COOKIE_MAX_AGE_MS = 15 * 60 * 1000;

@Controller('auth')
export class AuthController {
  private readonly isProduction: boolean;
  private readonly refreshMaxAgeMs: number;

  constructor(
    private readonly authService: AuthService,
    config: ConfigService,
  ) {
    this.isProduction = config.get<string>('NODE_ENV') === 'production';
    const refreshDays = Number(
      config.get<string>('JWT_REFRESH_TTL_DAYS', '30'),
    );
    this.refreshMaxAgeMs = refreshDays * 24 * 60 * 60 * 1000;
  }

  @Public()
  @Post('otp/request')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('OTP code sent successfully')
  requestOtp(
    @Body({ schema: requestOtpSchema }) body: RequestOtpInput,
    @Ip() ipAddress: string,
  ) {
    return this.authService.requestOtp(body.phone, { ipAddress });
  }

  @Public()
  @Post('otp/verify')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Signed in successfully')
  async verifyOtp(
    @Body({ schema: verifyOtpSchema }) body: VerifyOtpInput,
    @Ip() ipAddress: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.verifyOtp(
      body.phone,
      body.code,
      body.fullName,
      {
        ipAddress,
        userAgent: req.headers['user-agent'],
      },
    );

    this.setAuthCookies(res, result.accessToken, result.refreshToken);
    return { user: result.user };
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Session refreshed')
  async refresh(
    @Ip() ipAddress: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const cookies = req.cookies as Record<string, unknown> | undefined;
    const refreshToken = cookies?.[REFRESH_TOKEN_COOKIE];
    if (typeof refreshToken !== 'string' || !refreshToken) {
      throw new UnauthorizedException('Refresh token cookie is missing');
    }

    const result = await this.authService.refresh(refreshToken, {
      ipAddress,
      userAgent: req.headers['user-agent'],
    });

    this.setAuthCookies(res, result.accessToken, result.refreshToken);
    return { user: result.user };
  }

  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Logged out successfully')
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const cookies = req.cookies as Record<string, unknown> | undefined;
    const refreshToken = cookies?.[REFRESH_TOKEN_COOKIE];
    if (typeof refreshToken === 'string' && refreshToken) {
      await this.authService.logout(refreshToken);
    }
    this.clearAuthCookies(res);
    return { loggedOut: true };
  }

  @Get('me')
  me(@CurrentUser() user: User) {
    return user;
  }

  private baseCookieOptions(): CookieOptions {
    return {
      httpOnly: true,
      secure: this.isProduction,
      sameSite: 'lax',
    };
  }

  private setAuthCookies(
    res: Response,
    accessToken: string,
    refreshToken: string,
  ): void {
    const base = this.baseCookieOptions();
    res.cookie(ACCESS_TOKEN_COOKIE, accessToken, {
      ...base,
      path: '/',
      maxAge: ACCESS_COOKIE_MAX_AGE_MS,
    });
    res.cookie(REFRESH_TOKEN_COOKIE, refreshToken, {
      ...base,
      path: '/api/v1/auth',
      maxAge: this.refreshMaxAgeMs,
    });
  }

  private clearAuthCookies(res: Response): void {
    const base = this.baseCookieOptions();
    res.clearCookie(ACCESS_TOKEN_COOKIE, { ...base, path: '/' });
    res.clearCookie(REFRESH_TOKEN_COOKIE, { ...base, path: '/api/v1/auth' });
  }
}
