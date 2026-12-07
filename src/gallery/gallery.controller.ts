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
import { slugSchema, uuidSchema } from '../common/schemas/common.schemas.js';
import { UserRole, type User } from '../generated/prisma/client.js';
import {
  createGalleryCategorySchema,
  createGalleryItemSchema,
  listGalleryQuerySchema,
  updateGalleryCategorySchema,
  updateGalleryItemSchema,
  uploadGalleryImageSchema,
  type CreateGalleryCategoryInput,
  type CreateGalleryItemInput,
  type ListGalleryQuery,
  type UpdateGalleryCategoryInput,
  type UpdateGalleryItemInput,
  type UploadGalleryImageInput,
} from './gallery.schemas.js';
import { GalleryService } from './gallery.service.js';

@Controller('gallery')
export class GalleryController {
  constructor(private readonly galleryService: GalleryService) {}

  // ---- Categories (declared before :slug) ----

  @Public()
  @Get('categories')
  listCategories() {
    return this.galleryService.listCategories(false);
  }

  @Roles(UserRole.SUPER_ADMIN, UserRole.SECRETARY)
  @Get('categories/admin')
  listAllCategories() {
    return this.galleryService.listCategories(true);
  }

  @Roles(UserRole.SUPER_ADMIN, UserRole.SECRETARY)
  @Post('categories')
  @ResponseMessage('Gallery category created successfully')
  createCategory(
    @Body({ schema: createGalleryCategorySchema })
    body: CreateGalleryCategoryInput,
  ) {
    return this.galleryService.createCategory(body);
  }

  @Roles(UserRole.SUPER_ADMIN, UserRole.SECRETARY)
  @Patch('categories/:id')
  @ResponseMessage('Gallery category updated successfully')
  updateCategory(
    @Param('id', { schema: uuidSchema }) id: string,
    @Body({ schema: updateGalleryCategorySchema })
    body: UpdateGalleryCategoryInput,
  ) {
    return this.galleryService.updateCategory(id, body);
  }

  @Roles(UserRole.SUPER_ADMIN, UserRole.SECRETARY)
  @Delete('categories/:id')
  @ResponseMessage('Gallery category deleted successfully')
  deleteCategory(@Param('id', { schema: uuidSchema }) id: string) {
    return this.galleryService.deleteCategory(id);
  }

  // ---- Upload ----

  @Roles(UserRole.SUPER_ADMIN, UserRole.SECRETARY)
  @Post('upload')
  @ResponseMessage('Gallery image uploaded successfully')
  uploadImage(
    @Body({ schema: uploadGalleryImageSchema }) body: UploadGalleryImageInput,
  ) {
    return this.galleryService.uploadImage(body);
  }

  // ---- Items ----

  @Roles(UserRole.SUPER_ADMIN, UserRole.SECRETARY)
  @Get('admin/list')
  listAdminItems(@Query({ schema: listGalleryQuerySchema }) query: ListGalleryQuery) {
    return this.galleryService.listItems(query, true);
  }

  @Public()
  @Get()
  listItems(@Query({ schema: listGalleryQuerySchema }) query: ListGalleryQuery) {
    return this.galleryService.listItems(query, false);
  }

  @Public()
  @Get(':slug')
  findBySlug(@Param('slug', { schema: slugSchema }) slug: string) {
    return this.galleryService.findBySlug(slug);
  }

  @Roles(UserRole.SUPER_ADMIN, UserRole.SECRETARY)
  @Post()
  @ResponseMessage('Gallery item created successfully')
  createItem(
    @Body({ schema: createGalleryItemSchema }) body: CreateGalleryItemInput,
    @CurrentUser() user: User,
  ) {
    return this.galleryService.createItem(body, user.id);
  }

  @Roles(UserRole.SUPER_ADMIN, UserRole.SECRETARY)
  @Patch(':id')
  @ResponseMessage('Gallery item updated successfully')
  updateItem(
    @Param('id', { schema: uuidSchema }) id: string,
    @Body({ schema: updateGalleryItemSchema }) body: UpdateGalleryItemInput,
  ) {
    return this.galleryService.updateItem(id, body);
  }

  @Roles(UserRole.SUPER_ADMIN, UserRole.SECRETARY)
  @Delete(':id')
  @ResponseMessage('Gallery item deleted successfully')
  deleteItem(@Param('id', { schema: uuidSchema }) id: string) {
    return this.galleryService.softDeleteItem(id);
  }
}
