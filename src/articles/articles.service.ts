import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type {
  CreateArticleCategoryInput,
  CreateArticleInput,
  ListArticlesQuery,
  UpdateArticleCategoryInput,
  UpdateArticleInput,
} from './articles.schemas.js';

@Injectable()
export class ArticlesService {
  constructor(private readonly prisma: PrismaService) {}

  listCategories(includeInactive = false) {
    return this.prisma.articleCategory.findMany({
      where: includeInactive ? {} : { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
  }

  async createCategory(data: CreateArticleCategoryInput) {
    try {
      return await this.prisma.articleCategory.create({ data });
    } catch (error) {
      this.handlePrismaError(error, 'Article category slug already exists');
    }
  }

  async updateCategory(id: string, data: UpdateArticleCategoryInput) {
    const existing = await this.prisma.articleCategory.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Article category not found');
    }
    try {
      return await this.prisma.articleCategory.update({ where: { id }, data });
    } catch (error) {
      this.handlePrismaError(error, 'Article category slug already exists');
    }
  }

  async deleteCategory(id: string) {
    const existing = await this.prisma.articleCategory.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Article category not found');
    }
    await this.prisma.articleCategory.delete({ where: { id } });
    return { deleted: true };
  }

  async listArticles(query: ListArticlesQuery, includeUnpublished = false) {
    const where: Prisma.ArticleWhereInput = {
      deletedAt: null,
      ...(includeUnpublished ? {} : { isPublished: true }),
      ...(query.categorySlug ? { category: { slug: query.categorySlug } } : {}),
      ...(query.search
        ? {
            OR: [
              { title: { contains: query.search, mode: 'insensitive' } },
              { excerpt: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.article.findMany({
        where,
        select: {
          id: true,
          slug: true,
          title: true,
          excerpt: true,
          coverImageUrl: true,
          coverImageAlt: true,
          readingTimeMinutes: true,
          isPublished: true,
          publishedAt: true,
          viewsCount: true,
          seoTitle: true,
          seoDescription: true,
          category: { select: { id: true, name: true, slug: true } },
          author: { select: { id: true, fullName: true } },
          createdAt: true,
        },
        orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.article.count({ where }),
    ]);

    return {
      data: items,
      meta: {
        total,
        page: query.page,
        limit: query.limit,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  async findBySlug(slug: string) {
    const article = await this.prisma.article.findFirst({
      where: { slug, isPublished: true, deletedAt: null },
      include: {
        category: { select: { id: true, name: true, slug: true } },
        author: { select: { id: true, fullName: true } },
      },
    });
    if (!article) {
      throw new NotFoundException('Article not found');
    }

    await this.prisma.article.update({
      where: { id: article.id },
      data: { viewsCount: { increment: 1 } },
    });

    return { ...article, viewsCount: article.viewsCount + 1 };
  }

  async createArticle(data: CreateArticleInput, authorId: string) {
    try {
      return await this.prisma.article.create({
        data: {
          ...data,
          authorId,
          publishedAt: data.isPublished ? new Date() : null,
        },
        include: {
          category: { select: { id: true, name: true, slug: true } },
        },
      });
    } catch (error) {
      this.handlePrismaError(error, 'Article slug already exists');
    }
  }

  async updateArticle(id: string, data: UpdateArticleInput) {
    const existing = await this.prisma.article.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) {
      throw new NotFoundException('Article not found');
    }
    const publishedAt =
      data.isPublished && !existing.publishedAt ? new Date() : undefined;
    try {
      return await this.prisma.article.update({
        where: { id },
        data: {
          ...data,
          ...(publishedAt ? { publishedAt } : {}),
        },
        include: {
          category: { select: { id: true, name: true, slug: true } },
        },
      });
    } catch (error) {
      this.handlePrismaError(error, 'Article slug already exists');
    }
  }

  async softDeleteArticle(id: string) {
    const existing = await this.prisma.article.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) {
      throw new NotFoundException('Article not found');
    }
    await this.prisma.article.update({
      where: { id },
      data: { deletedAt: new Date(), isPublished: false },
    });
    return { deleted: true };
  }

  private handlePrismaError(error: unknown, conflictMessage: string): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2002') {
        throw new ConflictException(conflictMessage);
      }
      if (error.code === 'P2003') {
        throw new NotFoundException('Referenced article category not found');
      }
    }
    throw error;
  }
}
