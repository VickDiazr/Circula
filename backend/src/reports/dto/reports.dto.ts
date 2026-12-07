import { IsIn, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { Trim } from '../../common/transforms.js';

export class CreateReportDto {
  @IsIn(['DAMAGE', 'NOT_RETURNED', 'NOT_DELIVERED', 'NOT_AS_DESCRIBED'])
  type: 'DAMAGE' | 'NOT_RETURNED' | 'NOT_DELIVERED' | 'NOT_AS_DESCRIBED';

  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  description: string;
}
