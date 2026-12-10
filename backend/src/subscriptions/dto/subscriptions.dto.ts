import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';

export class ChangePlanDto {
  @IsInt()
  @Min(1)
  @Max(2_147_483_647)
  planId: number;

  @IsOptional()
  @IsIn(['APPROVE', 'FAIL', 'TIMEOUT'])
  simulateResult?: 'APPROVE' | 'FAIL' | 'TIMEOUT';
}
