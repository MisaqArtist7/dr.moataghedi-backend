import { Controller, Get, Param, Patch, Query } from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { ResponseMessage } from '../common/decorators/response-message.decorator.js';
import { uuidSchema } from '../common/schemas/common.schemas.js';
import type { User } from '../generated/prisma/client.js';
import {
  listMyNotificationsQuerySchema,
  type ListMyNotificationsQuery,
} from './notifications.schemas.js';
import { NotificationsService } from './notifications.service.js';

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get('my')
  findMine(
    @CurrentUser() user: User,
    @Query({ schema: listMyNotificationsQuerySchema })
    query: ListMyNotificationsQuery,
  ) {
    return this.notificationsService.findMine(user.id, query);
  }

  @Get('my/unread-count')
  getUnreadCount(@CurrentUser() user: User) {
    return this.notificationsService.getUnreadCount(user.id);
  }

  @Patch('my/read-all')
  @ResponseMessage('All notifications marked as read')
  markAllAsRead(@CurrentUser() user: User) {
    return this.notificationsService.markAllAsRead(user.id);
  }

  @Patch(':id/read')
  @ResponseMessage('Notification marked as read')
  markAsRead(
    @CurrentUser() user: User,
    @Param('id', { schema: uuidSchema }) id: string,
  ) {
    return this.notificationsService.markAsRead(user.id, id);
  }
}
