import { Module } from '@nestjs/common';
import { PaymentGatewayPort } from './payment-gateway.port.js';
import { PaymentsController } from './payments.controller.js';
import { PaymentsService } from './payments.service.js';
import { SimulatedGatewayDriver } from './simulated-gateway.driver.js';
import { WebhookSignatureGuard } from './webhook-signature.guard.js';

@Module({
  controllers: [PaymentsController],
  providers: [{ provide: PaymentGatewayPort, useClass: SimulatedGatewayDriver }, PaymentsService, WebhookSignatureGuard],
  exports: [PaymentsService, PaymentGatewayPort],
})
export class PaymentsModule {}
