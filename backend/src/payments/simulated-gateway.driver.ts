import { randomUUID } from 'node:crypto';
import { ChargeRequest, ChargeResponse, GatewayStatus, PaymentGatewayPort } from './payment-gateway.port.js';

export class SimulatedGatewayDriver extends PaymentGatewayPort {
  async charge(request: ChargeRequest): Promise<ChargeResponse> {
    switch (request.simulateResult) {
      case 'APPROVE':
        return { status: 'APPROVED', gatewayRef: `SIM-${randomUUID()}` };
      case 'FAIL':
        return { status: 'DECLINED', gatewayRef: null };
      default:
        return new Promise<ChargeResponse>(() => undefined);
    }
  }

  async getStatus(): Promise<GatewayStatus> {
    return { status: 'PENDING', gatewayRef: null };
  }

  async refund(): Promise<void> {
    return;
  }
}
