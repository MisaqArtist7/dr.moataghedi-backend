import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { ResponseMessage } from '../common/decorators/response-message.decorator.js';
import { uuidSchema } from '../common/schemas/common.schemas.js';
import { UserRole, type User } from '../generated/prisma/client.js';
import {
  adminUpdateUserSchema,
  listUsersQuerySchema,
  updateProfileSchema,
  type AdminUpdateUserInput,
  type ListUsersQuery,
  type UpdateProfileInput,
} from './users.schemas.js';
import { UsersService } from './users.service.js';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  getProfile(@CurrentUser() user: User) {
    return user;
  }

  @Patch('me')
  @ResponseMessage('Profile updated successfully')
  updateProfile(
    @CurrentUser() user: User,
    @Body({ schema: updateProfileSchema }) body: UpdateProfileInput,
  ) {
    return this.usersService.updateProfile(user.id, body);
  }

  @Roles(UserRole.SUPER_ADMIN, UserRole.SECRETARY)
  @Get()
  findAll(@Query({ schema: listUsersQuerySchema }) query: ListUsersQuery) {
    return this.usersService.findAll(query);
  }

  @Roles(UserRole.SUPER_ADMIN, UserRole.SECRETARY)
  @Get(':id')
  findOne(@Param('id', { schema: uuidSchema }) id: string) {
    return this.usersService.findOne(id);
  }

  @Roles(UserRole.SUPER_ADMIN)
  @Patch(':id')
  @ResponseMessage('User updated successfully')
  adminUpdate(
    @Param('id', { schema: uuidSchema }) id: string,
    @Body({ schema: adminUpdateUserSchema }) body: AdminUpdateUserInput,
  ) {
    return this.usersService.adminUpdate(id, body);
  }

  @Roles(UserRole.SUPER_ADMIN)
  @Delete(':id')
  @ResponseMessage('User deleted successfully')
  remove(@Param('id', { schema: uuidSchema }) id: string) {
    return this.usersService.softDelete(id);
  }
}
