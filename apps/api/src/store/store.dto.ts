import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsHexColor,
  IsInt,
  IsNotEmpty,
  IsString,
  Matches,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { ConsentAction, ConsentType } from '@prisma/client';

export class ThemeConfigDto {
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MaxLength(64)
  preset?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsHexColor()
  color_primary?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsHexColor()
  color_accent?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsHexColor()
  color_surface?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MaxLength(120)
  font_family?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsArray()
  @IsString({ each: true })
  home_sections?: string[];

  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MaxLength(160)
  hero_title?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MaxLength(300)
  hero_subtitle?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MaxLength(60)
  hero_cta_label?: string;
}

export class UpdateStoreConfigDto {
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  name?: string;

  @ValidateIf((_, value) => value !== undefined)
  @ValidateNested()
  @Type(() => ThemeConfigDto)
  themeConfig?: ThemeConfigDto;

  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MaxLength(20)
  contactPhone?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MaxLength(190)
  contactEmail?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MaxLength(20)
  bankCode?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MaxLength(32)
  bankAccountNo?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MaxLength(120)
  bankAccountName?: string;
}

export class CreateConsentDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  sessionId!: string;

  @IsEnum(ConsentType)
  consentType!: ConsentType;

  @IsString()
  @IsNotEmpty()
  @MaxLength(16)
  policyVersion!: string;

  @IsEnum(ConsentAction)
  action!: ConsentAction;
}

const UUID_ANY_VERSION_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class OrderItemInputDto {
  @IsString()
  @Matches(UUID_ANY_VERSION_REGEX, { message: 'variantId phải là UUID hợp lệ.' })
  variantId!: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  qty!: number;
}

export class CreateCustomerOrderDto {
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => OrderItemInputDto)
  items!: OrderItemInputDto[];

  @ValidateIf((_, value) => value !== undefined && value !== null)
  @IsString()
  @MaxLength(32)
  couponCode?: string | null;

  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  shippingName!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  shippingPhone!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  shippingAddress!: string;

  @ValidateIf((_, value) => value !== undefined && value !== null)
  @IsString()
  @MaxLength(500)
  note?: string | null;
}

export class CancelCustomerOrderDto {
  @ValidateIf((_, value) => value !== undefined && value !== null)
  @IsString()
  @MaxLength(300)
  reason?: string;
}
