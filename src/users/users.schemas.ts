import { z } from 'zod';
import {
  normalizeDigits,
  paginationSchema,
} from '../common/schemas/common.schemas.js';
import { UserRole } from '../generated/prisma/client.js';

export const updateProfileSchema = z
  .object({
    fullName: z.string().trim().min(2).max(150).optional(),
    nationalCode: z
      .string()
      .trim()
      .transform((val) => normalizeDigits(val))
      .refine((val) => /^\d{10}$/.test(val), {
        message: 'National code must be 10 digits',
      })
      .optional(),
    email: z.email().max(255).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided',
  });
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const adminUpdateUserSchema = z.object({
  fullName: z.string().trim().min(2).max(150).optional(),
  role: z.enum(UserRole).optional(),
  isActive: z.boolean().optional(),
});
export type AdminUpdateUserInput = z.infer<typeof adminUpdateUserSchema>;

export const listUsersQuerySchema = paginationSchema.extend({
  role: z.enum(UserRole).optional(),
  search: z.string().trim().max(100).optional(),
});
export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;
