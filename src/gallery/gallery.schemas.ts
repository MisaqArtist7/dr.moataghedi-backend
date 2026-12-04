import { z } from 'zod';
import {
  paginationSchema,
  slugSchema,
  uuidSchema,
} from '../common/schemas/common.schemas.js';
import { NoseType } from '../generated/prisma/client.js';

export const createGalleryCategorySchema = z.object({
  name: z.string().trim().min(2).max(100),
  slug: slugSchema.max(120),
  seoTitle: z.string().trim().max(160).optional(),
  seoDescription: z.string().trim().max(320).optional(),
  sortOrder: z.coerce.number().int().default(0),
  isActive: z.boolean().default(true),
});
export type CreateGalleryCategoryInput = z.infer<
  typeof createGalleryCategorySchema
>;

export const updateGalleryCategorySchema =
  createGalleryCategorySchema.partial();
export type UpdateGalleryCategoryInput = z.infer<
  typeof updateGalleryCategorySchema
>;

export const createGalleryItemSchema = z.object({
  slug: slugSchema.max(180),
  title: z.string().trim().min(2).max(200),
  summary: z.string().trim().min(2).max(500),
  description: z.string().trim().optional(),
  categoryId: uuidSchema,
  noseType: z.enum(NoseType).optional(),
  postOpDuration: z.string().trim().max(100).optional(),
  beforeImageUrl: z.string().trim().min(1).max(500),
  beforeImageAlt: z.string().trim().max(255).optional(),
  beforeLabel: z.string().trim().max(50).default('قبل'),
  afterImageUrl: z.string().trim().min(1).max(500).optional(),
  afterImageAlt: z.string().trim().max(255).optional(),
  afterLabel: z.string().trim().max(50).default('بعد'),
  seoTitle: z.string().trim().max(160).optional(),
  seoDescription: z.string().trim().max(320).optional(),
  isFeatured: z.boolean().default(false),
  isPublished: z.boolean().default(true),
  sortOrder: z.coerce.number().int().default(0),
});
export type CreateGalleryItemInput = z.infer<typeof createGalleryItemSchema>;

export const updateGalleryItemSchema = createGalleryItemSchema.partial();
export type UpdateGalleryItemInput = z.infer<typeof updateGalleryItemSchema>;

export const listGalleryQuerySchema = paginationSchema.extend({
  categorySlug: z.string().trim().max(120).optional(),
  noseType: z.enum(NoseType).optional(),
  featured: z.stringbool().optional(),
});
export type ListGalleryQuery = z.infer<typeof listGalleryQuerySchema>;
