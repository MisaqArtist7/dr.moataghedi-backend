import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface SmsSendResult {
  delivered: boolean;
  mode: 'test' | 'live';
}

@Injectable()
export class SmsService {
  private readonly logger = new Logger(SmsService.name);
  private readonly mode: 'test' | 'live';

  constructor(config: ConfigService) {
    this.mode =
      config.get<string>('SMS_MODE', 'test') === 'live' ? 'live' : 'test';
  }

  async sendOtp(phone: string, code: string): Promise<SmsSendResult> {
    if (this.mode === 'test') {
      this.logger.log(
        `[SMS TEST MODE] OTP for ${phone}: ${code}`,
      );
      return { delivered: true, mode: 'test' };
    }

    // Plug your real Iranian SMS provider (Kavenegar, SMS.ir, Melipayamak, etc.) here.
    this.logger.warn(
      `SMS_MODE=live is set, but no live SMS provider is configured yet (target: ${phone})`,
    );
    return { delivered: false, mode: 'live' };
  }

  async sendMessage(phone: string, text: string): Promise<SmsSendResult> {
    if (this.mode === 'test') {
      this.logger.log(`[SMS TEST MODE] Message to ${phone}: ${text}`);
      return { delivered: true, mode: 'test' };
    }

    this.logger.warn(
      `SMS_MODE=live is set, but no live SMS provider is configured yet (target: ${phone})`,
    );
    return { delivered: false, mode: 'live' };
  }
}
