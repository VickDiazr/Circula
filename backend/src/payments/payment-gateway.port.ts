export type SimulateResult = 'APPROVE' | 'FAIL' | 'TIMEOUT';

export interface ChargeRequest {
  reference: string;
  amount: number;
  simulateResult: SimulateResult;
}

export interface ChargeResponse {
  status: 'APPROVED' | 'DECLINED';
  gatewayRef: string | null;
}

export interface GatewayStatus {
  status: 'APPROVED' | 'DECLINED' | 'PENDING';
  gatewayRef: string | null;
}

export abstract class PaymentGatewayPort {
  abstract charge(request: ChargeRequest): Promise<ChargeResponse>;
  abstract getStatus(reference: string): Promise<GatewayStatus>;
  abstract refund(gatewayRef: string): Promise<void>;
}
