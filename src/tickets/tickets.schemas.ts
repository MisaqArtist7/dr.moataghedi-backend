import { z } from 'zod';
import { paginationSchema } from '../common/schemas/common.schemas.js';
import { TicketStatus } from '../generated/prisma/client.js';

export const createTicketSchema = z.object({
  subject: z.string().trim().min(3).max(200),
  message: z.string().trim().min(2).max(3000),
});
export type CreateTicketInput = z.infer<typeof createTicketSchema>;

export const replyTicketSchema = z.object({
  message: z.string().trim().min(1).max(3000),
});
export type ReplyTicketInput = z.infer<typeof replyTicketSchema>;

export const updateTicketStatusSchema = z.object({
  status: z.enum(TicketStatus),
});
export type UpdateTicketStatusInput = z.infer<typeof updateTicketStatusSchema>;

export const listTicketsQuerySchema = paginationSchema.extend({
  status: z.enum(TicketStatus).optional(),
  search: z.string().trim().max(100).optional(),
});
export type ListTicketsQuery = z.infer<typeof listTicketsQuerySchema>;
