import { z } from 'zod';
import {
  iranPhoneSchema,
  paginationSchema,
} from '../common/schemas/common.schemas.js';
import { ReviewStatus } from '../generated/prisma/client.js';

const optionalPhoneSchema = z
  .string()
  .trim()
  .optional()
  .nullable()
  .transform((val) => (!val ? null : val))
  .pipe(iranPhoneSchema.nullable());

const optionalTrimmedString = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((val) => (!val ? null : val));

export const createPublicReviewSchema = z.object({
  patientName: z
    .string()
    .trim()
    .min(2, 'نام باید حداقل ۲ کاراکتر باشد')
    .max(120, 'نام نمی‌تواند بیشتر از ۱۲۰ کاراکتر باشد'),
  rating: z.coerce.number().int().min(1).max(5).default(5),
  comment: z
    .string()
    .trim()
    .min(10, 'متن نظر باید حداقل ۱۰ کاراکتر باشد')
    .max(1500, 'متن نظر نمی‌تواند بیشتر از ۱۵۰۰ کاراکتر باشد'),
  procedureType: optionalTrimmedString(120),
  postOpDuration: optionalTrimmedString(80),
  wouldRecommend: z.boolean().default(true),
  phone: optionalPhoneSchema,
});
export type CreatePublicReviewInput = z.infer<typeof createPublicReviewSchema>;

export const createAdminReviewSchema = createPublicReviewSchema.extend({
  status: z.enum(ReviewStatus).default(ReviewStatus.APPROVED),
  isFeatured: z.boolean().default(false),
  staffReply: optionalTrimmedString(1000),
});
export type CreateAdminReviewInput = z.infer<typeof createAdminReviewSchema>;

export const updateAdminReviewSchema = z.object({
  patientName: z.string().trim().min(2).max(120).optional(),
  rating: z.coerce.number().int().min(1).max(5).optional(),
  comment: z.string().trim().min(10).max(1500).optional(),
  procedureType: optionalTrimmedString(120),
  postOpDuration: optionalTrimmedString(80),
  wouldRecommend: z.boolean().optional(),
  status: z.enum(ReviewStatus).optional(),
  isFeatured: z.boolean().optional(),
  staffReply: optionalTrimmedString(1000),
});
export type UpdateAdminReviewInput = z.infer<typeof updateAdminReviewSchema>;

export const listPublicReviewsQuerySchema = paginationSchema.extend({
  featured: z
    .enum(['true', 'false'])
    .transform((val) => val === 'true')
    .optional(),
});
export type ListPublicReviewsQuery = z.infer<
  typeof listPublicReviewsQuerySchema
>;

export const listAdminReviewsQuerySchema = paginationSchema.extend({
  status: z.enum(ReviewStatus).optional(),
  search: z.string().trim().max(120).optional(),
});
export type ListAdminReviewsQuery = z.infer<typeof listAdminReviewsQuerySchema>;
