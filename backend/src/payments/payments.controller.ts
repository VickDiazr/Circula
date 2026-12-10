import { Body, Controller, Headers, HttpCode, HttpStatus, Param, Post, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { AuthUser, CurrentUser } from '../common/current-user.decorator.js';
import { ParseIdPipe } from '../common/parse-id.pipe.js';
import { Public } from '../common/public.decorator.js';
import { PayReservationDto, PaymentWebhookDto } from './dto/payments.dto.js';
import { PaymentsService } from './payments.service.js';
import { WebhookSignatureGuard } from './webhook-signature.guard.js';

@ApiTags('Pagos')
@Controller()
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @ApiBearerAuth()
  @ApiHeader({ name: 'Idempotency-Key', required: true, description: 'UUID v4 por cada intento de pago' })
  @Post('reservations/:id/payments')
  async pay(
    @Param('id', ParseIdPipe) id: number,
    @CurrentUser() user: AuthUser,
    @Headers('idempotency-key') key: string | undefined,
    @Body() dto: PayReservationDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.payments.payReservation(user, id, key, dto.simulateResult);
    response.status(result.status);
    return result.body;
  }

  @Public()
  @UseGuards(WebhookSignatureGuard)
  @ApiHeader({ name: 'x-signature', required: true, description: 'HMAC-SHA256 en hexadecimal del cuerpo crudo' })
  @HttpCode(HttpStatus.NO_CONTENT)
  @Post('webhooks/payments')
  async webhook(@Body() dto: PaymentWebhookDto) {
    await this.payments.handleWebhook(dto.reference, dto.status, dto.gatewayRef);
  }
}
