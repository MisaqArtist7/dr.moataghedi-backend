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
import { Roles } from '../auth/decorators/roles.decorator.js';
import { ResponseMessage } from '../common/decorators/response-message.decorator.js';
import { uuidSchema } from '../common/schemas/common.schemas.js';
import { UserRole, type User } from '../generated/prisma/client.js';
import {
  createTicketSchema,
  listTicketsQuerySchema,
  replyTicketSchema,
  updateTicketStatusSchema,
  type CreateTicketInput,
  type ListTicketsQuery,
  type ReplyTicketInput,
  type UpdateTicketStatusInput,
} from './tickets.schemas.js';
import { TicketsService } from './tickets.service.js';

@Controller('tickets')
export class TicketsController {
  constructor(private readonly ticketsService: TicketsService) {}

  // ---- Patient / User routes (declared before :id) ----

  @Post()
  @ResponseMessage('Support ticket created successfully')
  createTicket(
    @CurrentUser() user: User,
    @Body({ schema: createTicketSchema }) body: CreateTicketInput,
  ) {
    return this.ticketsService.createTicket(user.id, body);
  }

  @Get('my')
  listMyTickets(
    @CurrentUser() user: User,
    @Query({ schema: listTicketsQuerySchema }) query: ListTicketsQuery,
  ) {
    return this.ticketsService.listMyTickets(user.id, query);
  }

  @Get('my/:id')
  getMyTicket(
    @CurrentUser() user: User,
    @Param('id', { schema: uuidSchema }) id: string,
  ) {
    return this.ticketsService.getMyTicket(user.id, id);
  }

  @Post('my/:id/messages')
  @ResponseMessage('Message sent successfully')
  replyAsUser(
    @CurrentUser() user: User,
    @Param('id', { schema: uuidSchema }) id: string,
    @Body({ schema: replyTicketSchema }) body: ReplyTicketInput,
  ) {
    return this.ticketsService.replyAsUser(user.id, id, body.message);
  }

  @Patch('my/:id/close')
  @ResponseMessage('Ticket closed successfully')
  closeMyTicket(
    @CurrentUser() user: User,
    @Param('id', { schema: uuidSchema }) id: string,
  ) {
    return this.ticketsService.closeMyTicket(user.id, id);
  }

  // ---- Admin / Secretary routes ----

  @Roles(UserRole.SUPER_ADMIN, UserRole.SECRETARY)
  @Get()
  listAllTickets(
    @Query({ schema: listTicketsQuerySchema }) query: ListTicketsQuery,
  ) {
    return this.ticketsService.listAllTickets(query);
  }

  @Roles(UserRole.SUPER_ADMIN, UserRole.SECRETARY)
  @Get(':id')
  getTicketForStaff(@Param('id', { schema: uuidSchema }) id: string) {
    return this.ticketsService.getTicketForStaff(id);
  }

  @Roles(UserRole.SUPER_ADMIN, UserRole.SECRETARY)
  @Post(':id/messages')
  @ResponseMessage('Reply sent successfully')
  replyAsStaff(
    @CurrentUser() user: User,
    @Param('id', { schema: uuidSchema }) id: string,
    @Body({ schema: replyTicketSchema }) body: ReplyTicketInput,
  ) {
    return this.ticketsService.replyAsStaff(user.id, id, body.message);
  }

  @Roles(UserRole.SUPER_ADMIN, UserRole.SECRETARY)
  @Patch(':id/status')
  @ResponseMessage('Ticket status updated successfully')
  updateStatus(
    @CurrentUser() user: User,
    @Param('id', { schema: uuidSchema }) id: string,
    @Body({ schema: updateTicketStatusSchema }) body: UpdateTicketStatusInput,
  ) {
    return this.ticketsService.updateStatus(user.id, id, body.status);
  }

  @Roles(UserRole.SUPER_ADMIN, UserRole.SECRETARY)
  @Delete(':id')
  @ResponseMessage('تیکت به سطل زباله منتقل شد.')
  softDeleteTicket(@Param('id', { schema: uuidSchema }) id: string) {
    return this.ticketsService.softDeleteTicket(id);
  }
}
