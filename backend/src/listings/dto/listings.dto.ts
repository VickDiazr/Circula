import { IsInt, IsNotEmpty, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { EmptyToUndefined, OptionalNumber, ToNumber, Trim } from '../../common/transforms.js';

export class CreateListingDto {
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  title: string;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  description: string;

  @ToNumber()
  @IsInt()
  @Min(1)
  @Max(2_000_000_000)
  pricePerDay: number;

  @ToNumber()
  @IsInt()
  @Min(1)
  @Max(2_147_483_647)
  categoryId: number;

  @ToNumber()
  @IsInt()
  @Min(1)
  @Max(2_147_483_647)
  zoneId: number;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  pickupAddress: string;
}

export class ListListingsQueryDto {
  @EmptyToUndefined()
  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  @OptionalNumber()
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(2_147_483_647)
  categoryId?: number;

  @OptionalNumber()
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(2_147_483_647)
  zoneId?: number;

  @OptionalNumber()
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1_000_000)
  page?: number;

  @OptionalNumber()
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(50)
  pageSize?: number;
}
