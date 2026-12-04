import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { Public } from '../auth/decorators/public.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { ResponseMessage } from '../common/decorators/response-message.decorator.js';
import { uuidSchema } from '../common/schemas/common.schemas.js';
import { UserRole } from '../generated/prisma/client.js';
import {
  createSurgeryStepSchema,
  updateSurgeryStepSchema,
  type CreateSurgeryStepInput,
  type UpdateSurgeryStepInput,
} from './surgery-steps.schemas.js';
import { SurgeryStepsService } from './surgery-steps.service.js';

@Controller('surgery-steps')
export class SurgeryStepsController {
  constructor(private readonly surgeryStepsService: SurgeryStepsService) {}

  @Public()
  @Get()
  findAll() {
    return this.surgeryStepsService.findAll(false);
  }

  @Roles(UserRole.SUPER_ADMIN, UserRole.SECRETARY)
  @Get('admin')
  findAllAdmin() {
    return this.surgeryStepsService.findAll(true);
  }

  @Roles(UserRole.SUPER_ADMIN, UserRole.SECRETARY)
  @Post()
  @ResponseMessage('Surgery step created successfully')
  create(
    @Body({ schema: createSurgeryStepSchema }) body: CreateSurgeryStepInput,
  ) {
    return this.surgeryStepsService.create(body);
  }

  @Roles(UserRole.SUPER_ADMIN, UserRole.SECRETARY)
  @Patch(':id')
  @ResponseMessage('Surgery step updated successfully')
  update(
    @Param('id', { schema: uuidSchema }) id: string,
    @Body({ schema: updateSurgeryStepSchema }) body: UpdateSurgeryStepInput,
  ) {
    return this.surgeryStepsService.update(id, body);
  }

  @Roles(UserRole.SUPER_ADMIN)
  @Delete(':id')
  @ResponseMessage('Surgery step deleted successfully')
  remove(@Param('id', { schema: uuidSchema }) id: string) {
    return this.surgeryStepsService.remove(id);
  }
}
