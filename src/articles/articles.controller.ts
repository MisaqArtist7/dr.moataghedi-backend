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
  createArticleCategorySchema,
  createArticleSchema,
  listArticlesQuerySchema,
  updateArticleCategorySchema,
  updateArticleSchema,
  type CreateArticleCategoryInput,
  type CreateArticleInput,
  type ListArticlesQuery,
  type UpdateArticleCategoryInput,
  type UpdateArticleInput,
} from './articles.schemas.js';
import { ArticlesService } from './articles.service.js';

@Controller('articles')
export class ArticlesController {
  constructor(private readonly articlesService: ArticlesService) {}

  @Public()
  @Get('categories')
  listCategories() {
    return this.articlesService.listCategories(false);
  }

  @Roles(UserRole.SUPER_ADMIN, UserRole.SECRETARY)
  @Post('categories')
  @ResponseMessage('Article category created successfully')
  createCategory(
    @Body({ schema: createArticleCategorySchema })
    body: CreateArticleCategoryInput,
  ) {
    return this.articlesService.createCategory(body);
  }

  @Roles(UserRole.SUPER_ADMIN, UserRole.SECRETARY)
  @Patch('categories/:id')
  @ResponseMessage('Article category updated successfully')
  updateCategory(
    @Param('id', { schema: uuidSchema }) id: string,
    @Body({ schema: updateArticleCategorySchema })
    body: UpdateArticleCategoryInput,
  ) {
    return this.articlesService.updateCategory(id, body);
  }

  @Roles(UserRole.SUPER_ADMIN)
  @Delete('categories/:id')
  @ResponseMessage('Article category deleted successfully')
  deleteCategory(@Param('id', { schema: uuidSchema }) id: string) {
    return this.articlesService.deleteCategory(id);
  }

  @Roles(UserRole.SUPER_ADMIN, UserRole.SECRETARY)
  @Get('admin/list')
  listAdmin(
    @Query({ schema: listArticlesQuerySchema }) query: ListArticlesQuery,
  ) {
    return this.articlesService.listArticles(query, true);
  }

  @Public()
  @Get()
  listPublic(
    @Query({ schema: listArticlesQuerySchema }) query: ListArticlesQuery,
  ) {
    return this.articlesService.listArticles(query, false);
  }

  @Public()
  @Get(':slug')
  findBySlug(@Param('slug', { schema: slugSchema }) slug: string) {
    return this.articlesService.findBySlug(slug);
  }

  @Roles(UserRole.SUPER_ADMIN, UserRole.SECRETARY)
  @Post()
  @ResponseMessage('Article created successfully')
  createArticle(
    @Body({ schema: createArticleSchema }) body: CreateArticleInput,
    @CurrentUser() user: User,
  ) {
    return this.articlesService.createArticle(body, user.id);
  }

  @Roles(UserRole.SUPER_ADMIN, UserRole.SECRETARY)
  @Patch(':id')
  @ResponseMessage('Article updated successfully')
  updateArticle(
    @Param('id', { schema: uuidSchema }) id: string,
    @Body({ schema: updateArticleSchema }) body: UpdateArticleInput,
  ) {
    return this.articlesService.updateArticle(id, body);
  }

  @Roles(UserRole.SUPER_ADMIN, UserRole.SECRETARY)
  @Delete(':id')
  @ResponseMessage('Article deleted successfully')
  deleteArticle(@Param('id', { schema: uuidSchema }) id: string) {
    return this.articlesService.softDeleteArticle(id);
  }
}
