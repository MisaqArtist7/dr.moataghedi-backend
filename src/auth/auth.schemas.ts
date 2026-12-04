import { z } from 'zod';
import {
  iranPhoneSchema,
  normalizeDigits,
} from '../common/schemas/common.schemas.js';

export const requestOtpSchema = z.object({
  phone: iranPhoneSchema,
});
export type RequestOtpInput = z.infer<typeof requestOtpSchema>;

export const verifyOtpSchema = z.object({
  phone: iranPhoneSchema,
  code: z
    .string()
    .trim()
    .transform((val) => normalizeDigits(val))
    .refine((val) => /^\d{6}$/.test(val), {
      message: 'OTP code must be a 6-digit number',
    }),
  fullName: z.string().trim().min(2).max(150).optional(),
});
export type VerifyOtpInput = z.infer<typeof verifyOtpSchema>;

export const refreshTokenSchema = z.object({
  refreshToken: z.string().trim().min(20),
});
export type RefreshTokenInput = z.infer<typeof refreshTokenSchema>;
