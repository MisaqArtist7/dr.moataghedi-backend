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
import { z } from 'zod';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Public } from '../auth/decorators/public.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { ResponseMessage } from '../common/decorators/response-message.decorator.js';
import { uuidSchema } from '../common/schemas/common.schemas.js';
import {
  ConsultationType,
  UserRole,
  type User,
} from '../generated/prisma/client.js';
import {
  createConsultationSchema,
  listConsultationsQuerySchema,
  scheduleConsultationSchema,
  updateConsultationStaffSchema,
  type CreateConsultationInput,
  type ListConsultationsQuery,
  type ScheduleConsultationInput,
  type UpdateConsultationStaffInput,
} from './consultations.schemas.js';
import { ConsultationsService } from './consultations.service.js';

const trackingCodeSchema = z.string().trim().min(3).max(20);

@Controller('consultations')
export class ConsultationsController {
  constructor(private readonly consultationsService: ConsultationsService) {}

  @Public()
  @Post()
  @ResponseMessage('Consultation request submitted successfully')
  create(
    @Body({ schema: createConsultationSchema }) body: CreateConsultationInput,
    @CurrentUser() user?: User,
  ) {
    return this.consultationsService.create(body, user?.id);
  }

  @Public()
  @Get('track/:trackingCode')
  trackByCode(
    @Param('trackingCode', { schema: trackingCodeSchema })
    trackingCode: string,
  ) {
    return this.consultationsService.trackByCode(trackingCode);
  }

  @Get('my')
  findMine(@CurrentUser() user: User) {
    return this.consultationsService.findMyConsultations(user.id, user.phone);
  }

  @Patch('my/:id/cancel')
  @ResponseMessage('درخواست نوبت شما با موفقیت لغو شد.')
  cancelMine(
    @Param('id', { schema: uuidSchema }) id: string,
    @CurrentUser() user: User,
  ) {
    return this.consultationsService.cancelMyConsultation(
      id,
      user.id,
      user.phone,
    );
  }

  @Roles(UserRole.SUPER_ADMIN, UserRole.SECRETARY)
  @Get('stats')
  getStats() {
    return this.consultationsService.getStats();
  }

  @Roles(UserRole.SUPER_ADMIN, UserRole.SECRETARY)
  @Get('in-person')
  findInPerson(
    @Query({ schema: listConsultationsQuerySchema })
    query: ListConsultationsQuery,
  ) {
    return this.consultationsService.findAll({
      ...query,
      type: ConsultationType.IN_PERSON,
    });
  }

  @Roles(UserRole.SUPER_ADMIN, UserRole.SECRETARY)
  @Get('online')
  findOnline(
    @Query({ schema: listConsultationsQuerySchema })
    query: ListConsultationsQuery,
  ) {
    return this.consultationsService.findAll({
      ...query,
      type: ConsultationType.ONLINE,
    });
  }

  @Roles(UserRole.SUPER_ADMIN, UserRole.SECRETARY)
  @Get()
  findAll(
    @Query({ schema: listConsultationsQuerySchema })
    query: ListConsultationsQuery,
  ) {
    return this.consultationsService.findAll(query);
  }

  @Roles(UserRole.SUPER_ADMIN, UserRole.SECRETARY)
  @Get(':id')
  findOne(@Param('id', { schema: uuidSchema }) id: string) {
    return this.consultationsService.findOne(id);
  }

  @Roles(UserRole.SUPER_ADMIN, UserRole.SECRETARY)
  @Patch(':id/schedule')
  @ResponseMessage('Visit scheduled successfully')
  scheduleVisit(
    @Param('id', { schema: uuidSchema }) id: string,
    @Body({ schema: scheduleConsultationSchema })
    body: ScheduleConsultationInput,
    @CurrentUser() user: User,
  ) {
    return this.consultationsService.scheduleVisit(id, body, user.id);
  }

  @Roles(UserRole.SUPER_ADMIN, UserRole.SECRETARY)
  @Patch(':id')
  @ResponseMessage('Consultation request updated successfully')
  updateByStaff(
    @Param('id', { schema: uuidSchema }) id: string,
    @Body({ schema: updateConsultationStaffSchema })
    body: UpdateConsultationStaffInput,
    @CurrentUser() user: User,
  ) {
    return this.consultationsService.updateByStaff(id, body, user.id);
  }

  @Roles(UserRole.SUPER_ADMIN)
  @Delete(':id')
  @ResponseMessage('Consultation request deleted successfully')
  remove(@Param('id', { schema: uuidSchema }) id: string) {
    return this.consultationsService.softDelete(id);
  }
}
