import { IsEnum, IsNotEmpty, IsString, MaxLength, ValidateIf } from 'class-validator';
import { ExchangeStatus, OrderStatus } from '@prisma/client';

export class UpdateOrderStatusDto {
  @IsEnum(OrderStatus)
  status!: OrderStatus;

  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MaxLength(64)
  trackingCode?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MaxLength(300)
  reason?: string;
}

export class CancelOrderDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  reason!: string;
}

export class ReconcileOrderDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  note!: string;
}

export class ReviewExchangeRequestDto {
  @IsEnum(ExchangeStatus)
  status!: ExchangeStatus;

  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MaxLength(300)
  reviewNote?: string;
}
