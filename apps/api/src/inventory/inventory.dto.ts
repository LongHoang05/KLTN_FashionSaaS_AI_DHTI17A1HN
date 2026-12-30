import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsNotEmpty, IsString, Matches, MaxLength, ValidateIf } from 'class-validator';
import { InventoryTxType } from '@prisma/client';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class AdjustInventoryDto {
  @IsString()
  @Matches(UUID_PATTERN, { message: 'variantId phải là UUID hợp lệ.' })
  variantId!: string;

  @IsEnum(InventoryTxType)
  txType!: InventoryTxType;

  @Type(() => Number)
  @IsInt()
  deltaQty!: number;

  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  note?: string;
}
