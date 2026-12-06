import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type {
  CreateFaqCategoryInput,
  CreateFaqInput,
  ListFaqQuery,
  UpdateFaqCategoryInput,
  UpdateFaqInput,
} from './faqs.schemas.js';

@Injectable()
export class FaqsService {
  constructor(private readonly prisma: PrismaService) {}

  listCategories(includeInactive = false) {
    return this.prisma.faqCategory.findMany({
      where: includeInactive ? {} : { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
  }

  async createCategory(data: CreateFaqCategoryInput) {
    try {
      return await this.prisma.faqCategory.create({ data });
    } catch (error) {
      this.handlePrismaError(error);
    }
  }

  async updateCategory(id: string, data: UpdateFaqCategoryInput) {
    const existing = await this.prisma.faqCategory.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('FAQ category not found');
    }
    try {
      return await this.prisma.faqCategory.update({ where: { id }, data });
    } catch (error) {
      this.handlePrismaError(error);
    }
  }

  async deleteCategory(id: string) {
    const existing = await this.prisma.faqCategory.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('FAQ category not found');
    }
    await this.prisma.faqCategory.delete({ where: { id } });
    return { deleted: true };
  }

  listFaqs(query: ListFaqQuery, includeUnpublished = false) {
    return this.prisma.faq.findMany({
      where: {
        ...(includeUnpublished ? {} : { isPublished: true }),
        ...(query.phase ? { phase: query.phase } : {}),
        ...(query.categorySlug
          ? { category: { slug: query.categorySlug } }
          : {}),
      },
      include: {
        category: { select: { id: true, name: true, slug: true } },
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
  }

  async createFaq(data: CreateFaqInput) {
    try {
      return await this.prisma.faq.create({
        data,
        include: {
          category: { select: { id: true, name: true, slug: true } },
        },
      });
    } catch (error) {
      this.handlePrismaError(error);
    }
  }

  async updateFaq(id: string, data: UpdateFaqInput) {
    const existing = await this.prisma.faq.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('FAQ not found');
    }
    try {
      return await this.prisma.faq.update({
        where: { id },
        data,
        include: {
          category: { select: { id: true, name: true, slug: true } },
        },
      });
    } catch (error) {
      this.handlePrismaError(error);
    }
  }

  async deleteFaq(id: string) {
    const existing = await this.prisma.faq.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('FAQ not found');
    }
    await this.prisma.faq.delete({ where: { id } });
    return { deleted: true };
  }

  private handlePrismaError(error: unknown): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2002') {
        throw new ConflictException('FAQ category slug already exists');
      }
      if (error.code === 'P2003') {
        throw new NotFoundException('Referenced FAQ category not found');
      }
    }
    throw error;
  }
}
