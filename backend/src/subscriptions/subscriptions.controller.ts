import { Body, Controller, Get, Headers, Post, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { AuthUser, CurrentUser } from '../common/current-user.decorator.js';
import { ChangePlanDto } from './dto/subscriptions.dto.js';
import { SubscriptionsService } from './subscriptions.service.js';

@ApiTags('Suscripción')
@ApiBearerAuth()
@Controller('me/subscription')
export class SubscriptionsController {
  constructor(private readonly subscriptions: SubscriptionsService) {}

  @Get()
  current(@CurrentUser() user: AuthUser) {
    return this.subscriptions.current(user);
  }

  @ApiHeader({ name: 'Idempotency-Key', required: true, description: 'UUID v4 por cada intento de pago' })
  @Post()
  async change(
    @CurrentUser() user: AuthUser,
    @Headers('idempotency-key') key: string | undefined,
    @Body() dto: ChangePlanDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.subscriptions.change(user, key, dto);
    response.status(result.status);
    return result.body;
  }
}
