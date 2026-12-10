import { IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class PayReservationDto {
  @IsIn(['APPROVE', 'FAIL', 'TIMEOUT'])
  simulateResult: 'APPROVE' | 'FAIL' | 'TIMEOUT';
}

export class PaymentWebhookDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  reference: string;

  @IsIn(['APPROVED', 'DECLINED'])
  status: 'APPROVED' | 'DECLINED';

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  gatewayRef?: string;
}
