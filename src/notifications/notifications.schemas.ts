import { z } from 'zod';
import { paginationSchema } from '../common/schemas/common.schemas.js';

export const listMyNotificationsQuerySchema = paginationSchema.extend({
  unreadOnly: z.stringbool().optional().default(false),
});
export type ListMyNotificationsQuery = z.infer<
  typeof listMyNotificationsQuerySchema
>;
