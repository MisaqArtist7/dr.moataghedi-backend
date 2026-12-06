import { z } from 'zod';
import {
  iranPhoneSchema,
  paginationSchema,
} from '../common/schemas/common.schemas.js';
import {
  ConsultationStatus,
  ConsultationType,
  NoseType,
  PhotoAngle,
} from '../generated/prisma/client.js';

export const consultationAttachmentSchema = z.object({
  fileUrl: z.string().trim().min(1).max(500),
  angle: z.enum(PhotoAngle).default(PhotoAngle.OTHER),
  label: z.string().trim().max(100).optional(),
});

export const createConsultationSchema = z.object({
  fullName: z.string().trim().min(2).max(150),
  phone: iranPhoneSchema,
  age: z.coerce.number().int().min(14).max(90).optional(),
  city: z.string().trim().max(100).optional(),
  type: z.enum(ConsultationType).default(ConsultationType.IN_PERSON),
  noseType: z.enum(NoseType).optional(),
  hasPreviousSurgery: z.boolean().default(false),
  hasBreathingIssue: z.boolean().default(false),
  preferredDate: z.coerce.date().optional(),
  patientNote: z.string().trim().max(2000).optional(),
  attachments: z.array(consultationAttachmentSchema).max(6).optional(),
});
export type CreateConsultationInput = z.infer<typeof createConsultationSchema>;

export const updateConsultationStaffSchema = z.object({
  status: z.enum(ConsultationStatus).optional(),
  scheduledAt: z.coerce.date().nullable().optional(),
  queueNumber: z.coerce
    .number()
    .int()
    .positive()
    .max(9999)
    .nullable()
    .optional(),
  clinicMessage: z.string().trim().max(1000).nullable().optional(),
  staffNote: z.string().trim().max(2000).nullable().optional(),
});
export type UpdateConsultationStaffInput = z.infer<
  typeof updateConsultationStaffSchema
>;

export const scheduleConsultationSchema = z.object({
  scheduledAt: z.coerce.date(),
  queueNumber: z.coerce.number().int().positive().max(9999).optional(),
  clinicMessage: z.string().trim().max(1000).nullable().optional(),
  staffNote: z.string().trim().max(2000).nullable().optional(),
  sendSms: z.boolean().default(true),
});
export type ScheduleConsultationInput = z.infer<
  typeof scheduleConsultationSchema
>;

export const listConsultationsQuerySchema = paginationSchema.extend({
  status: z.enum(ConsultationStatus).optional(),
  type: z.enum(ConsultationType).optional(),
  scheduledDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'scheduledDate must be YYYY-MM-DD')
    .optional(),
  search: z.string().trim().max(100).optional(),
});
export type ListConsultationsQuery = z.infer<
  typeof listConsultationsQuerySchema
>;
