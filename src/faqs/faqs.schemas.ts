import { z } from 'zod';
import { slugSchema, uuidSchema } from '../common/schemas/common.schemas.js';
import { FaqPhase } from '../generated/prisma/client.js';

export const createFaqCategorySchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: slugSchema.max(140),
  sortOrder: z.coerce.number().int().default(0),
  isActive: z.boolean().default(true),
});
export type CreateFaqCategoryInput = z.infer<typeof createFaqCategorySchema>;

export const updateFaqCategorySchema = createFaqCategorySchema.partial();
export type UpdateFaqCategoryInput = z.infer<typeof updateFaqCategorySchema>;

export const createFaqSchema = z.object({
  categoryId: uuidSchema.nullable().optional(),
  phase: z.enum(FaqPhase).default(FaqPhase.BEFORE_SURGERY),
  tag: z.string().trim().max(100).nullable().optional(),
  question: z.string().trim().min(3).max(300),
  answer: z.string().trim().min(3),
  sortOrder: z.coerce.number().int().default(0),
  isPublished: z.boolean().default(true),
});
export type CreateFaqInput = z.infer<typeof createFaqSchema>;

export const updateFaqSchema = createFaqSchema.partial();
export type UpdateFaqInput = z.infer<typeof updateFaqSchema>;

export const listFaqQuerySchema = z.object({
  categorySlug: z.string().trim().max(140).optional(),
  phase: z.enum(FaqPhase).optional(),
});
export type ListFaqQuery = z.infer<typeof listFaqQuerySchema>;
