import { IsEnum, IsIn, IsInt, IsOptional, Matches, Max, Min } from 'class-validator';
import { DeliveryMethod, ReservationStatus } from '../../../generated/prisma/client.js';
import { EmptyToUndefined } from '../../common/transforms.js';

export class CreateReservationDto {
  @IsInt()
  @Min(1)
  @Max(2_147_483_647)
  listingId: number;

  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  startDate: string;

  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  endDate: string;

  @IsEnum(DeliveryMethod)
  deliveryMethod: DeliveryMethod;
}

export class ReplyReservationDto {
  @IsIn(['ACCEPT', 'REJECT'])
  decision: 'ACCEPT' | 'REJECT';
}

export class ListReservationsQueryDto {
  @IsIn(['renter', 'owner'])
  as: 'renter' | 'owner';

  @EmptyToUndefined()
  @IsOptional()
  @IsEnum(ReservationStatus)
  status?: ReservationStatus;
}

