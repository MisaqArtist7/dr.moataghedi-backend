import { z } from 'zod';
import {
  paginationSchema,
  slugSchema,
  uuidSchema,
} from '../common/schemas/common.schemas.js';

export const createArticleCategorySchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: slugSchema.max(140),
  seoTitle: z.string().trim().max(160).optional(),
  seoDescription: z.string().trim().max(320).optional(),
  sortOrder: z.coerce.number().int().default(0),
  isActive: z.boolean().default(true),
});
export type CreateArticleCategoryInput = z.infer<
  typeof createArticleCategorySchema
>;

export const updateArticleCategorySchema =
  createArticleCategorySchema.partial();
export type UpdateArticleCategoryInput = z.infer<
  typeof updateArticleCategorySchema
>;

export const createArticleSchema = z.object({
  slug: slugSchema.max(200),
  title: z.string().trim().min(3).max(250),
  excerpt: z.string().trim().min(3).max(500),
  content: z.string().trim().min(10),
  coverImageUrl: z.string().trim().max(500).optional(),
  coverImageAlt: z.string().trim().max(255).optional(),
  readingTimeMinutes: z.coerce.number().int().min(1).max(120).default(3),
  categoryId: uuidSchema.optional(),
  seoTitle: z.string().trim().max(160).optional(),
  seoDescription: z.string().trim().max(320).optional(),
  canonicalUrl: z.string().trim().max(500).optional(),
  isPublished: z.boolean().default(false),
});
export type CreateArticleInput = z.infer<typeof createArticleSchema>;

export const updateArticleSchema = createArticleSchema.partial();
export type UpdateArticleInput = z.infer<typeof updateArticleSchema>;

export const listArticlesQuerySchema = paginationSchema.extend({
  categorySlug: z.string().trim().max(140).optional(),
  search: z.string().trim().max(100).optional(),
});
export type ListArticlesQuery = z.infer<typeof listArticlesQuerySchema>;
