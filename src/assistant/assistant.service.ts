import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type {
  CreateAssistantTopicInput,
  UpdateAssistantTopicInput,
} from './assistant.schemas.js';

@Injectable()
export class AssistantService {
  constructor(private readonly prisma: PrismaService) {}

  listPublicTopics() {
    return this.prisma.assistantTopic.findMany({
      where: { isActive: true },
      select: {
        id: true,
        title: true,
        category: true,
        sortOrder: true,
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
  }

  async askTopic(topicId: string) {
    const topic = await this.prisma.assistantTopic.findFirst({
      where: { id: topicId, isActive: true },
    });

    if (!topic) {
      throw new NotFoundException('Assistant topic not found');
    }

    await this.prisma.assistantTopic.update({
      where: { id: topic.id },
      data: { clickCount: { increment: 1 } },
    });

    return {
      id: topic.id,
      title: topic.title,
      category: topic.category,
      answer: topic.answer,
      ctaLabel: topic.ctaLabel,
      ctaUrl: topic.ctaUrl,
    };
  }

  listAdminTopics() {
    return this.prisma.assistantTopic.findMany({
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
  }

  createTopic(data: CreateAssistantTopicInput) {
    return this.prisma.assistantTopic.create({ data });
  }

  async updateTopic(id: string, data: UpdateAssistantTopicInput) {
    const existing = await this.prisma.assistantTopic.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Assistant topic not found');
    }
    return this.prisma.assistantTopic.update({ where: { id }, data });
  }

  async deleteTopic(id: string) {
    const existing = await this.prisma.assistantTopic.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Assistant topic not found');
    }
    await this.prisma.assistantTopic.delete({ where: { id } });
    return { deleted: true };
  }
}
