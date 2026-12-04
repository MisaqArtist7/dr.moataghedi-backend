import { z } from 'zod';

const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

export function normalizeDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, (d) => String(PERSIAN_DIGITS.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(ARABIC_DIGITS.indexOf(d)));
}

export const uuidSchema = z.uuid('Invalid UUID format');

export const iranPhoneSchema = z
  .string()
  .trim()
  .transform((val) => normalizeDigits(val).replace(/[\s-]/g, ''))
  .transform((val) => (val.startsWith('+98') ? `0${val.slice(3)}` : val))
  .refine((val) => /^09\d{9}$/.test(val), {
    message: 'Phone number must be a valid Iranian mobile number (09xxxxxxxxx)',
  });

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type PaginationQuery = z.infer<typeof paginationSchema>;

export const slugSchema = z
  .string()
  .trim()
  .min(1)
  .max(200)
  .regex(/^[a-z0-9\u0600-\u06FF-]+$/i, 'Invalid slug format');
