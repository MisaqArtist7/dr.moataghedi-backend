import { z } from 'zod';

export const settingKeySchema = z
  .string()
  .trim()
  .min(2)
  .max(100)
  .regex(/^[a-z0-9_.-]+$/i, 'Invalid setting key format');

export const upsertSiteSettingSchema = z.object({
  value: z.unknown().refine((val) => val !== undefined, {
    message: 'Setting value is required',
  }),
  description: z.string().trim().max(255).optional(),
});
export type UpsertSiteSettingInput = z.infer<typeof upsertSiteSettingSchema>;
