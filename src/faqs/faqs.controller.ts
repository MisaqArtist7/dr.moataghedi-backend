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
import { Public } from '../auth/decorators/public.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { ResponseMessage } from '../common/decorators/response-message.decorator.js';
import { uuidSchema } from '../common/schemas/common.schemas.js';
import { UserRole } from '../generated/prisma/client.js';
import {
  createFaqCategorySchema,
  createFaqSchema,
  listFaqQuerySchema,
  updateFaqCategorySchema,
  updateFaqSchema,
  type CreateFaqCategoryInput,
  type CreateFaqInput,
  type ListFaqQuery,
  type UpdateFaqCategoryInput,
  type UpdateFaqInput,
} from './faqs.schemas.js';
import { FaqsService } from './faqs.service.js';

@Controller('faqs')
export class FaqsController {
  constructor(private readonly faqsService: FaqsService) {}

  @Public()
  @Get('categories')
  listCategories() {
    return this.faqsService.listCategories(false);
  }

  @Roles(UserRole.SUPER_ADMIN, UserRole.SECRETARY)
  @Post('categories')
  @ResponseMessage('FAQ category created successfully')
  createCategory(
    @Body({ schema: createFaqCategorySchema }) body: CreateFaqCategoryInput,
  ) {
    return this.faqsService.createCategory(body);
  }

  @Roles(UserRole.SUPER_ADMIN, UserRole.SECRETARY)
  @Patch('categories/:id')
  @ResponseMessage('FAQ category updated successfully')
  updateCategory(
    @Param('id', { schema: uuidSchema }) id: string,
    @Body({ schema: updateFaqCategorySchema }) body: UpdateFaqCategoryInput,
  ) {
    return this.faqsService.updateCategory(id, body);
  }

  @Roles(UserRole.SUPER_ADMIN)
  @Delete('categories/:id')
  @ResponseMessage('FAQ category deleted successfully')
  deleteCategory(@Param('id', { schema: uuidSchema }) id: string) {
    return this.faqsService.deleteCategory(id);
  }

  @Roles(UserRole.SUPER_ADMIN, UserRole.SECRETARY)
  @Get('admin')
  listAdminFaqs(@Query({ schema: listFaqQuerySchema }) query: ListFaqQuery) {
    return this.faqsService.listFaqs(query, true);
  }

  @Public()
  @Get()
  listFaqs(@Query({ schema: listFaqQuerySchema }) query: ListFaqQuery) {
    return this.faqsService.listFaqs(query, false);
  }

  @Roles(UserRole.SUPER_ADMIN, UserRole.SECRETARY)
  @Post()
  @ResponseMessage('FAQ created successfully')
  createFaq(@Body({ schema: createFaqSchema }) body: CreateFaqInput) {
    return this.faqsService.createFaq(body);
  }

  @Roles(UserRole.SUPER_ADMIN, UserRole.SECRETARY)
  @Patch(':id')
  @ResponseMessage('FAQ updated successfully')
  updateFaq(
    @Param('id', { schema: uuidSchema }) id: string,
    @Body({ schema: updateFaqSchema }) body: UpdateFaqInput,
  ) {
    return this.faqsService.updateFaq(id, body);
  }

  @Roles(UserRole.SUPER_ADMIN, UserRole.SECRETARY)
  @Delete(':id')
  @ResponseMessage('FAQ deleted successfully')
  deleteFaq(@Param('id', { schema: uuidSchema }) id: string) {
    return this.faqsService.deleteFaq(id);
  }
}
