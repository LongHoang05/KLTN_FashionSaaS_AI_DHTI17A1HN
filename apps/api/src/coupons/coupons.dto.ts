import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsString,
  Matches,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { DiscountType } from '@prisma/client';

const COUPON_CODE_PATTERN = /^[A-Z0-9_-]+$/;

export class CreateCouponDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(32)
  @Matches(COUPON_CODE_PATTERN, {
    message: 'Mã voucher chỉ gồm chữ IN HOA, số, gạch dưới hoặc gạch ngang.',
  })
  code!: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MaxLength(255)
  description?: string;

  @IsEnum(DiscountType)
  discountType!: DiscountType;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  discountValue!: number;

  @ValidateIf((_, value) => value !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(1000)
  maxDiscountVnd?: number;

  @ValidateIf((_, value) => value !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(0)
  minOrderVnd?: number;

  @ValidateIf((_, value) => value !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(1)
  maxUses?: number;

  @ValidateIf((_, value) => value !== undefined)
  @IsDateString()
  startsAt?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsDateString()
  endsAt?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsBoolean()
  isPublicForAi?: boolean;

  @ValidateIf((_, value) => value !== undefined)
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateCouponDto {
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MaxLength(255)
  description?: string;

  @ValidateIf((_, value) => value !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(1)
  discountValue?: number;

  @ValidateIf((_, value) => value !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(1000)
  maxDiscountVnd?: number;

  @ValidateIf((_, value) => value !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(0)
  minOrderVnd?: number;

  @ValidateIf((_, value) => value !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(1)
  maxUses?: number;

  @ValidateIf((_, value) => value !== undefined)
  @IsDateString()
  endsAt?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsBoolean()
  isPublicForAi?: boolean;

  @ValidateIf((_, value) => value !== undefined)
  @IsBoolean()
  isActive?: boolean;
}

export class ValidateCouponDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(32)
  code!: string;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  subtotalVnd!: number;
}
