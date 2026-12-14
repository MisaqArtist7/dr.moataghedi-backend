import { z } from 'zod';

export const adminLoginSchema = z.object({
  username: z.string().trim().min(1, 'نام کاربری الزامی است'),
  password: z.string().min(1, 'رمز عبور الزامی است'),
});
export type AdminLoginInput = z.infer<typeof adminLoginSchema>;

export const refreshTokenSchema = z.object({
  refreshToken: z.string().trim().min(20),
});
export type RefreshTokenInput = z.infer<typeof refreshTokenSchema>;
