import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser } from '../common/current-user.decorator.js';
import { ParseIdPipe } from '../common/parse-id.pipe.js';
import { CreateReservationDto, ListReservationsQueryDto, ReplyReservationDto } from './dto/reservations.dto.js';
import { ReservationsService } from './reservations.service.js';

@ApiTags('Reservas')
@ApiBearerAuth()
@Controller()
export class ReservationsController {
  constructor(private readonly reservations: ReservationsService) {}

  @Post('reservations')
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateReservationDto) {
    return this.reservations.create(user, dto);
  }

  @Get('me/reservations')
  list(@CurrentUser() user: AuthUser, @Query() query: ListReservationsQueryDto) {
    return this.reservations.list(user, query);
  }

  @Get('reservations/:id')
  get(@Param('id', ParseIdPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.reservations.get(id, user);
  }

  @HttpCode(HttpStatus.OK)
  @Post('reservations/:id/reply')
  reply(@Param('id', ParseIdPipe) id: number, @CurrentUser() user: AuthUser, @Body() dto: ReplyReservationDto) {
    return this.reservations.reply(id, user, dto);
  }

  @HttpCode(HttpStatus.OK)
  @Post('reservations/:id/cancel')
  cancel(@Param('id', ParseIdPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.reservations.cancel(id, user);
  }

  @HttpCode(HttpStatus.OK)
  @Post('reservations/:id/confirm-delivery')
  confirmDelivery(@Param('id', ParseIdPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.reservations.confirmDelivery(id, user);
  }

  @HttpCode(HttpStatus.OK)
  @Post('reservations/:id/confirm-return')
  confirmReturn(@Param('id', ParseIdPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.reservations.confirmReturn(id, user);
  }
}
