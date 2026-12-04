import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type {
  CreateSurgeryStepInput,
  UpdateSurgeryStepInput,
} from './surgery-steps.schemas.js';

@Injectable()
export class SurgeryStepsService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(includeUnpublished = false) {
    return this.prisma.surgeryStep.findMany({
      where: includeUnpublished ? {} : { isPublished: true },
      orderBy: { stepNumber: 'asc' },
    });
  }

  async create(data: CreateSurgeryStepInput) {
    try {
      return await this.prisma.surgeryStep.create({ data });
    } catch (error) {
      this.handlePrismaError(error);
    }
  }

  async update(id: string, data: UpdateSurgeryStepInput) {
    const existing = await this.prisma.surgeryStep.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Surgery step not found');
    }
    try {
      return await this.prisma.surgeryStep.update({ where: { id }, data });
    } catch (error) {
      this.handlePrismaError(error);
    }
  }

  async remove(id: string) {
    const existing = await this.prisma.surgeryStep.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Surgery step not found');
    }
    await this.prisma.surgeryStep.delete({ where: { id } });
    return { deleted: true };
  }

  private handlePrismaError(error: unknown): never {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw new ConflictException('A surgery step with this number already exists');
    }
    throw error;
  }
}
