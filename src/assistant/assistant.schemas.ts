import { z } from 'zod';
import { uuidSchema } from '../common/schemas/common.schemas.js';

export const askAssistantSchema = z.object({
  topicId: uuidSchema,
});
export type AskAssistantInput = z.infer<typeof askAssistantSchema>;

export const createAssistantTopicSchema = z.object({
  title: z.string().trim().min(2).max(200),
  category: z.string().trim().max(100).nullable().optional(),
  answer: z.string().trim().min(2),
  ctaLabel: z.string().trim().max(100).nullable().optional(),
  ctaUrl: z.string().trim().max(300).nullable().optional(),
  sortOrder: z.coerce.number().int().default(0),
  isActive: z.boolean().default(true),
});
export type CreateAssistantTopicInput = z.infer<
  typeof createAssistantTopicSchema
>;

export const updateAssistantTopicSchema = createAssistantTopicSchema.partial();
export type UpdateAssistantTopicInput = z.infer<
  typeof updateAssistantTopicSchema
>;
