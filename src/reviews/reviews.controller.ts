import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Public } from '../auth/decorators/public.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { ResponseMessage } from '../common/decorators/response-message.decorator.js';
import { uuidSchema } from '../common/schemas/common.schemas.js';
import { UserRole, type User } from '../generated/prisma/client.js';
import {
  createAdminReviewSchema,
  createPublicReviewSchema,
  listAdminReviewsQuerySchema,
  listPublicReviewsQuerySchema,
  updateAdminReviewSchema,
  type CreateAdminReviewInput,
  type CreatePublicReviewInput,
  type ListAdminReviewsQuery,
  type ListPublicReviewsQuery,
  type UpdateAdminReviewInput,
} from './reviews.schemas.js';
import { ReviewsService } from './reviews.service.js';

@Controller('reviews')
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Public()
  @Get()
  listPublic(
    @Query({ schema: listPublicReviewsQuerySchema })
    query: ListPublicReviewsQuery,
  ) {
    return this.reviewsService.listPublic(query);
  }

  @Public()
  @Get('summary')
  getSummary() {
    return this.reviewsService.getPublicSummary();
  }

  @Public()
  @Post()
  @ResponseMessage(
    'نظر شما با موفقیت ثبت شد و پس از تایید مدیریت در سایت نمایش داده می‌شود.',
  )
  createPublic(
    @Body({ schema: createPublicReviewSchema }) body: CreatePublicReviewInput,
    @CurrentUser() user?: User,
  ) {
    return this.reviewsService.createPublic(body, user?.id);
  }

  @Roles(UserRole.SUPER_ADMIN, UserRole.SECRETARY)
  @Get('admin')
  listAdmin(
    @Query({ schema: listAdminReviewsQuerySchema })
    query: ListAdminReviewsQuery,
  ) {
    return this.reviewsService.listAdmin(query);
  }

  @Roles(UserRole.SUPER_ADMIN, UserRole.SECRETARY)
  @Post('admin')
  @ResponseMessage('نظر مراجع با موفقیت ثبت شد.')
  createAdmin(
    @Body({ schema: createAdminReviewSchema }) body: CreateAdminReviewInput,
    @CurrentUser() user: User,
  ) {
    return this.reviewsService.createAdmin(body, user.id);
  }

  @Roles(UserRole.SUPER_ADMIN, UserRole.SECRETARY)
  @Patch('admin/:id')
  @ResponseMessage('نظر مراجع با موفقیت به‌روزرسانی شد.')
  updateAdmin(
    @Param('id', { schema: uuidSchema }) id: string,
    @Body({ schema: updateAdminReviewSchema }) body: UpdateAdminReviewInput,
    @CurrentUser() user: User,
  ) {
    return this.reviewsService.updateAdmin(id, body, user.id);
  }

  @Roles(UserRole.SUPER_ADMIN, UserRole.SECRETARY)
  @Delete('admin/:id')
  @ResponseMessage('نظر مراجع با موفقیت حذف شد.')
  removeAdmin(@Param('id', { schema: uuidSchema }) id: string) {
    return this.reviewsService.removeAdmin(id);
  }
}
