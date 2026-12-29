import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsNotEmpty, IsString, IsUUID, MaxLength, ValidateIf } from 'class-validator';
import { InventoryTxType } from '@prisma/client';

export class AdjustInventoryDto {
  @IsUUID()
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
