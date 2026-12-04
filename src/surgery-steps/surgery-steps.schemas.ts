import { z } from 'zod';

export const createSurgeryStepSchema = z.object({
  stepNumber: z.coerce.number().int().min(1).max(100),
  title: z.string().trim().min(2).max(200),
  summary: z.string().trim().min(2).max(500),
  description: z.string().trim().optional(),
  icon: z.string().trim().max(100).optional(),
  imageUrl: z.string().trim().max(500).optional(),
  imageAlt: z.string().trim().max(255).optional(),
  durationLabel: z.string().trim().max(100).optional(),
  isPublished: z.boolean().default(true),
});
export type CreateSurgeryStepInput = z.infer<typeof createSurgeryStepSchema>;

export const updateSurgeryStepSchema = createSurgeryStepSchema.partial();
export type UpdateSurgeryStepInput = z.infer<typeof updateSurgeryStepSchema>;
