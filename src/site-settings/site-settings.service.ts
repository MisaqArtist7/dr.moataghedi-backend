import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { UpsertSiteSettingInput } from './site-settings.schemas.js';

@Injectable()
export class SiteSettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    const rows = await this.prisma.siteSetting.findMany({
      orderBy: { key: 'asc' },
    });
    const map: Record<string, unknown> = {};
    for (const row of rows) {
      map[row.key] = row.value;
    }
    return map;
  }

  async findByKey(key: string) {
    const setting = await this.prisma.siteSetting.findUnique({
      where: { key },
    });
    if (!setting) {
      throw new NotFoundException(`Setting "${key}" not found`);
    }
    return setting;
  }

  upsert(key: string, data: UpsertSiteSettingInput, updatedById: string) {
    const jsonValue = data.value as Prisma.InputJsonValue;
    return this.prisma.siteSetting.upsert({
      where: { key },
      create: {
        key,
        value: jsonValue,
        description: data.description,
        updatedById,
      },
      update: {
        value: jsonValue,
        ...(data.description !== undefined
          ? { description: data.description }
          : {}),
        updatedById,
      },
    });
  }

  async remove(key: string) {
    await this.findByKey(key);
    await this.prisma.siteSetting.delete({ where: { key } });
    return { deleted: true };
  }
}
