import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Ip,
  Post,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { ResponseMessage } from '../common/decorators/response-message.decorator.js';
import type { User } from '../generated/prisma/client.js';
import {
  refreshTokenSchema,
  requestOtpSchema,
  verifyOtpSchema,
  type RefreshTokenInput,
  type RequestOtpInput,
  type VerifyOtpInput,
} from './auth.schemas.js';
import { AuthService } from './auth.service.js';
import { CurrentUser } from './decorators/current-user.decorator.js';
import { Public } from './decorators/public.decorator.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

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
  verifyOtp(
    @Body({ schema: verifyOtpSchema }) body: VerifyOtpInput,
    @Ip() ipAddress: string,
    @Req() req: Request,
  ) {
    return this.authService.verifyOtp(body.phone, body.code, body.fullName, {
      ipAddress,
      userAgent: req.headers['user-agent'],
    });
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Session refreshed')
  refresh(
    @Body({ schema: refreshTokenSchema }) body: RefreshTokenInput,
    @Ip() ipAddress: string,
    @Req() req: Request,
  ) {
    return this.authService.refresh(body.refreshToken, {
      ipAddress,
      userAgent: req.headers['user-agent'],
    });
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Logged out successfully')
  logout(@Body({ schema: refreshTokenSchema }) body: RefreshTokenInput) {
    return this.authService.logout(body.refreshToken);
  }

  @Get('me')
  me(@CurrentUser() user: User) {
    return user;
  }
}
