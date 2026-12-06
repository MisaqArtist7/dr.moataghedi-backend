import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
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
  askAssistantSchema,
  createAssistantTopicSchema,
  updateAssistantTopicSchema,
  type AskAssistantInput,
  type CreateAssistantTopicInput,
  type UpdateAssistantTopicInput,
} from './assistant.schemas.js';
import { AssistantService } from './assistant.service.js';

@Controller('assistant')
export class AssistantController {
  constructor(private readonly assistantService: AssistantService) {}

  @Public()
  @Get('topics')
  listPublicTopics() {
    return this.assistantService.listPublicTopics();
  }

  @Public()
  @Post('ask')
  @HttpCode(HttpStatus.OK)
  askTopic(@Body({ schema: askAssistantSchema }) body: AskAssistantInput) {
    return this.assistantService.askTopic(body.topicId);
  }

  @Roles(UserRole.SUPER_ADMIN, UserRole.SECRETARY)
  @Get('admin/topics')
  listAdminTopics() {
    return this.assistantService.listAdminTopics();
  }

  @Roles(UserRole.SUPER_ADMIN, UserRole.SECRETARY)
  @Post('topics')
  @ResponseMessage('Assistant topic created successfully')
  createTopic(
    @Body({ schema: createAssistantTopicSchema })
    body: CreateAssistantTopicInput,
  ) {
    return this.assistantService.createTopic(body);
  }

  @Roles(UserRole.SUPER_ADMIN, UserRole.SECRETARY)
  @Patch('topics/:id')
  @ResponseMessage('Assistant topic updated successfully')
  updateTopic(
    @Param('id', { schema: uuidSchema }) id: string,
    @Body({ schema: updateAssistantTopicSchema })
    body: UpdateAssistantTopicInput,
  ) {
    return this.assistantService.updateTopic(id, body);
  }

  @Roles(UserRole.SUPER_ADMIN, UserRole.SECRETARY)
  @Delete('topics/:id')
  @ResponseMessage('Assistant topic deleted successfully')
  deleteTopic(@Param('id', { schema: uuidSchema }) id: string) {
    return this.assistantService.deleteTopic(id);
  }
}
