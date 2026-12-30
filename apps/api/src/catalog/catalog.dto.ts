import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsHexColor,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsObject,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { ColorFamily, FitType, GarmentCategory, ProductStatus } from '@prisma/client';

const SLUG_PATTERN = /^[a-z0-9-]+$/;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class ListStorefrontProductsQueryDto {
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MaxLength(63)
  slug?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MaxLength(120)
  category?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsEnum(ColorFamily)
  colorFamily?: ColorFamily;

  @ValidateIf((_, value) => value !== undefined)
  @IsEnum(GarmentCategory)
  garmentCategory?: GarmentCategory;

  @ValidateIf((_, value) => value !== undefined)
  @Transform(({ value }) => {
    if (value === 'true' || value === true) return true;
    if (value === 'false' || value === false) return false;
    return value;
  })
  @IsBoolean()
  arReady?: boolean;

  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MaxLength(120)
  q?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  sort?: 'newest' | 'price_asc' | 'price_desc';

  @ValidateIf((_, value) => value !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ValidateIf((_, value) => value !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number;
}

export class CreateCategoryDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name!: string;

  @ValidateIf((_, value) => value !== undefined && value !== '')
  @IsString()
  @MaxLength(120)
  @Matches(SLUG_PATTERN, { message: 'slug chỉ được chứa chữ thường, số và dấu gạch ngang.' })
  slug?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @Matches(UUID_PATTERN, { message: 'parentId phải là UUID hợp lệ.' })
  parentId?: string;

  @ValidateIf((_, value) => value !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(0)
  sortOrder?: number;
}

export class CreateVariantInputDto {
  @ValidateIf((_, value) => value !== undefined && value !== '')
  @IsString()
  @MaxLength(64)
  sku?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  colorName!: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsHexColor()
  colorHex?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(16)
  size!: string;

  @Type(() => Number)
  @IsInt()
  @Min(1000)
  priceVnd!: number;

  @ValidateIf((_, value) => value !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(0)
  onHandQty?: number;

  @ValidateIf((_, value) => value !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(0)
  lowStockThreshold?: number;
}

export class CreateMerchantProductDto {
  @IsString()
  @Matches(UUID_PATTERN, { message: 'categoryId phải là UUID hợp lệ.' })
  categoryId!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name!: string;

  @ValidateIf((_, value) => value !== undefined && value !== '')
  @IsString()
  @MaxLength(160)
  @Matches(SLUG_PATTERN, { message: 'slug chỉ được chứa chữ thường, số và dấu gạch ngang.' })
  slug?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  description?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsEnum(GarmentCategory)
  garmentCategory?: GarmentCategory;

  @ValidateIf((_, value) => value !== undefined)
  @IsEnum(ColorFamily)
  colorFamily?: ColorFamily;

  @ValidateIf((_, value) => value !== undefined)
  @IsEnum(FitType)
  fitType?: FitType;

  @ValidateIf((_, value) => value !== undefined)
  @IsEnum(ProductStatus)
  status?: ProductStatus;

  @ValidateIf((_, value) => value !== undefined)
  @IsObject()
  attributes?: Record<string, unknown>;

  @ValidateIf((_, value) => value !== undefined)
  @IsObject()
  sizeChartJson?: Record<string, unknown>;

  @ValidateIf((_, value) => value !== undefined)
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateVariantInputDto)
  variants?: CreateVariantInputDto[];

  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MaxLength(500)
  primaryImageUrl?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsObject()
  primaryImageMetrics?: {
    laplacianScore?: number;
    brightnessYv?: number;
    poseOk?: boolean;
    fileSizeKb?: number;
  };
}

export class UploadCatalogMediaDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(2_200_000)
  dataUrl!: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MaxLength(180)
  fileName?: string;
}

export class UpdateMerchantProductDto {
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @Matches(UUID_PATTERN, { message: 'categoryId phải là UUID hợp lệ.' })
  categoryId?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  @Matches(SLUG_PATTERN, { message: 'slug chỉ được chứa chữ thường, số và dấu gạch ngang.' })
  slug?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  description?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsEnum(GarmentCategory)
  garmentCategory?: GarmentCategory;

  @ValidateIf((_, value) => value !== undefined)
  @IsEnum(ColorFamily)
  colorFamily?: ColorFamily;

  @ValidateIf((_, value) => value !== undefined)
  @IsEnum(FitType)
  fitType?: FitType;

  @ValidateIf((_, value) => value !== undefined)
  @IsEnum(ProductStatus)
  status?: ProductStatus;

  @ValidateIf((_, value) => value !== undefined)
  @IsBoolean()
  isTryonReady?: boolean;

  @ValidateIf((_, value) => value !== undefined)
  @IsObject()
  attributes?: Record<string, unknown>;

  @ValidateIf((_, value) => value !== undefined)
  @IsObject()
  sizeChartJson?: Record<string, unknown>;
}

export class UpdateVariantInputDto {
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  sku?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  colorName?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsHexColor()
  colorHex?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @IsNotEmpty()
  @MaxLength(16)
  size?: string;

  @ValidateIf((_, value) => value !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(1000)
  priceVnd?: number;

  @ValidateIf((_, value) => value !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(0)
  lowStockThreshold?: number;

  @ValidateIf((_, value) => value !== undefined)
  @IsBoolean()
  isActive?: boolean;
}

export class CreateProductImageDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  storagePath!: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsBoolean()
  isPrimary?: boolean;

  @ValidateIf((_, value) => value !== undefined)
  @IsBoolean()
  isFlatlay?: boolean;

  @ValidateIf((_, value) => value !== undefined)
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  laplacianScore?: number;

  @ValidateIf((_, value) => value !== undefined)
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(255)
  brightnessYv?: number;

  @ValidateIf((_, value) => value !== undefined)
  @IsBoolean()
  poseOk?: boolean;
}
