import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type {
  CreateGalleryCategoryInput,
  CreateGalleryItemInput,
  ListGalleryQuery,
  UpdateGalleryCategoryInput,
  UpdateGalleryItemInput,
  UploadGalleryImageInput,
} from './gallery.schemas.js';

const MAX_UPLOAD_BYTES = 6 * 1024 * 1024; // 6MB

function buildAutoSlug(prefix: string): string {
  return `${prefix}-${randomUUID().slice(0, 8)}`;
}

@Injectable()
export class GalleryService {
  constructor(private readonly prisma: PrismaService) {}

  // ---- Categories ----

  listCategories(includeInactive = false) {
    return this.prisma.galleryCategory.findMany({
      where: includeInactive ? {} : { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
  }

  async createCategory(data: CreateGalleryCategoryInput) {
    const slug = data.slug?.trim() || buildAutoSlug('cat');
    try {
      return await this.prisma.galleryCategory.create({
        data: { ...data, slug },
      });
    } catch (error) {
      this.handlePrismaError(error, 'Gallery category slug already exists');
    }
  }

  async updateCategory(id: string, data: UpdateGalleryCategoryInput) {
    const existing = await this.prisma.galleryCategory.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Gallery category not found');
    }
    try {
      return await this.prisma.galleryCategory.update({ where: { id }, data });
    } catch (error) {
      this.handlePrismaError(error, 'Gallery category slug already exists');
    }
  }

  async deleteCategory(id: string) {
    const existing = await this.prisma.galleryCategory.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Gallery category not found');
    }
    try {
      await this.prisma.galleryCategory.delete({ where: { id } });
      return { deleted: true };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2003'
      ) {
        throw new ConflictException(
          'امکان حذف این لیبل وجود ندارد؛ ابتدا نمونه کارهای متصل به آن را ویرایش یا حذف کنید.',
        );
      }
      throw error;
    }
  }

  // ---- Items ----

  async listItems(query: ListGalleryQuery, includeUnpublished = false) {
    const where: Prisma.GalleryItemWhereInput = {
      deletedAt: null,
      ...(includeUnpublished ? {} : { isPublished: true }),
      ...(query.categorySlug ? { category: { slug: query.categorySlug } } : {}),
      ...(query.noseType ? { noseType: query.noseType } : {}),
      ...(query.featured !== undefined ? { isFeatured: query.featured } : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.galleryItem.findMany({
        where,
        include: {
          category: { select: { id: true, name: true, slug: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.galleryItem.count({ where }),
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
    const item = await this.prisma.galleryItem.findFirst({
      where: { slug, isPublished: true, deletedAt: null },
      include: {
        category: { select: { id: true, name: true, slug: true } },
      },
    });
    if (!item) {
      throw new NotFoundException('Gallery item not found');
    }
    return item;
  }

  async uploadImage(input: UploadGalleryImageInput) {
    const match = /^data:image\/(jpeg|jpg|png|webp);base64,(.+)$/.exec(
      input.dataUrl,
    );
    if (!match) {
      throw new BadRequestException('فرمت تصویر نامعتبر است.');
    }

    const rawExt = match[1];
    const ext = rawExt === 'jpeg' ? 'jpg' : rawExt;
    const buffer = Buffer.from(match[2], 'base64');

    if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
      throw new BadRequestException(
        'حجم تصویر باید کمتر از ۶ مگابایت باشد.',
      );
    }

    const dir = process.env.VERCEL
      ? join('/tmp', 'uploads', 'gallery')
      : join(process.cwd(), 'uploads', 'gallery');
    await mkdir(dir, { recursive: true });
    const filename = `${Date.now()}-${randomUUID().slice(0, 8)}.${ext}`;
    await writeFile(join(dir, filename), buffer);

    return {
      url: `/uploads/gallery/${filename}`,
      size: buffer.length,
    };
  }

  async createItem(data: CreateGalleryItemInput, createdById: string) {
    const slug = data.slug?.trim() || buildAutoSlug('case');
    const afterImageUrl = data.afterImageUrl?.trim() || null;
    try {
      return await this.prisma.galleryItem.create({
        data: { ...data, slug, afterImageUrl, createdById },
        include: {
          category: { select: { id: true, name: true, slug: true } },
        },
      });
    } catch (error) {
      this.handlePrismaError(error, 'Gallery item slug already exists');
    }
  }

  async updateItem(id: string, data: UpdateGalleryItemInput) {
    const existing = await this.prisma.galleryItem.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) {
      throw new NotFoundException('Gallery item not found');
    }
    const normalizedAfterUrl =
      data.afterImageUrl === undefined
        ? undefined
        : data.afterImageUrl?.trim() || null;
    try {
      return await this.prisma.galleryItem.update({
        where: { id },
        data: {
          ...data,
          ...(normalizedAfterUrl !== undefined
            ? { afterImageUrl: normalizedAfterUrl }
            : {}),
        },
        include: {
          category: { select: { id: true, name: true, slug: true } },
        },
      });
    } catch (error) {
      this.handlePrismaError(error, 'Gallery item slug already exists');
    }
  }

  async softDeleteItem(id: string) {
    const existing = await this.prisma.galleryItem.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) {
      throw new NotFoundException('Gallery item not found');
    }
    await this.prisma.galleryItem.update({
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
        throw new NotFoundException('Referenced gallery category not found');
      }
    }
    throw error;
  }
}
