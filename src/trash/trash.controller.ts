import { Controller, Delete, Get, Param, Patch } from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { ResponseMessage } from '../common/decorators/response-message.decorator.js';
import { uuidSchema } from '../common/schemas/common.schemas.js';
import { UserRole, type User } from '../generated/prisma/client.js';
import { TrashService } from './trash.service.js';

@Controller('trash')
export class TrashController {
  constructor(private readonly trashService: TrashService) {}

  @Roles(UserRole.SUPER_ADMIN, UserRole.SECRETARY)
  @Get()
  listAll() {
    return this.trashService.listAll();
  }

  @Roles(UserRole.SUPER_ADMIN, UserRole.SECRETARY)
  @Patch('tickets/:id/restore')
  @ResponseMessage('تیکت با موفقیت بازگردانی شد.')
  restoreTicket(@Param('id', { schema: uuidSchema }) id: string) {
    return this.trashService.restoreTicket(id);
  }

  @Roles(UserRole.SUPER_ADMIN)
  @Delete('tickets/:id/permanent')
  @ResponseMessage('تیکت برای همیشه حذف شد.')
  permanentDeleteTicket(@Param('id', { schema: uuidSchema }) id: string) {
    return this.trashService.permanentDeleteTicket(id);
  }

  @Roles(UserRole.SUPER_ADMIN, UserRole.SECRETARY)
  @Patch('consultations/:id/restore')
  @ResponseMessage('نوبت ویزیت با موفقیت بازگردانی شد.')
  restoreConsultation(@Param('id', { schema: uuidSchema }) id: string) {
    return this.trashService.restoreConsultation(id);
  }

  @Roles(UserRole.SUPER_ADMIN)
  @Delete('consultations/:id/permanent')
  @ResponseMessage('نوبت ویزیت برای همیشه حذف شد.')
  permanentDeleteConsultation(@Param('id', { schema: uuidSchema }) id: string) {
    return this.trashService.permanentDeleteConsultation(id);
  }

  @Roles(UserRole.SUPER_ADMIN)
  @Patch('users/:id/restore')
  @ResponseMessage('کاربر با موفقیت رفع مسدودی و بازگردانی شد.')
  restoreUser(@Param('id', { schema: uuidSchema }) id: string) {
    return this.trashService.restoreUser(id);
  }

  @Roles(UserRole.SUPER_ADMIN)
  @Delete('users/:id/permanent')
  @ResponseMessage('کاربر برای همیشه حذف شد.')
  permanentDeleteUser(
    @Param('id', { schema: uuidSchema }) id: string,
    @CurrentUser() user: User,
  ) {
    return this.trashService.permanentDeleteUser(id, user.id);
  }
}
