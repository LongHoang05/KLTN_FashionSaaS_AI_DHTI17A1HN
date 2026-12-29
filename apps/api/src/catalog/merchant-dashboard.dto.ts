import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsHexColor,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsString,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

export class MerchantThemeSettingsDto {
  @ValidateIf((_, v) => v !== undefined)
  @IsHexColor()
  color_primary?: string;

  @ValidateIf((_, v) => v !== undefined)
  @IsHexColor()
  color_accent?: string;

  @ValidateIf((_, v) => v !== undefined)
  @IsHexColor()
  color_surface?: string;

  @ValidateIf((_, v) => v !== undefined)
  @IsString()
  @MaxLength(32)
  mode?: 'light' | 'dark';

  @ValidateIf((_, v) => v !== undefined)
  @IsString()
  @MaxLength(300)
  logo_url?: string;

  @ValidateIf((_, v) => v !== undefined)
  @IsString()
  @MaxLength(300)
  banner_url?: string;

  @ValidateIf((_, v) => v !== undefined)
  @IsString()
  @MaxLength(160)
  hero_title?: string;

  @ValidateIf((_, v) => v !== undefined)
  @IsString()
  @MaxLength(300)
  hero_subtitle?: string;
}

export class UpdateMerchantSettingsDto {
  @ValidateIf((_, v) => v !== undefined)
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  name?: string;

  @ValidateIf((_, v) => v !== undefined)
  @ValidateNested()
  @Type(() => MerchantThemeSettingsDto)
  themeConfig?: MerchantThemeSettingsDto;

  @ValidateIf((_, v) => v !== undefined)
  @IsString()
  @MaxLength(20)
  bankCode?: string;

  @ValidateIf((_, v) => v !== undefined)
  @IsString()
  @MaxLength(32)
  bankAccountNo?: string;

  @ValidateIf((_, v) => v !== undefined)
  @IsString()
  @MaxLength(120)
  bankAccountName?: string;

  @ValidateIf((_, v) => v !== undefined)
  @IsString()
  @MaxLength(20)
  contactPhone?: string;

  @ValidateIf((_, v) => v !== undefined)
  @IsString()
  @MaxLength(190)
  contactEmail?: string;
}

export class UploadKnowledgeDocDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  fileName!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  mimeType!: string;

  @ValidateIf((_, v) => v !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pageCount?: number;

  @IsString()
  extractedText!: string;
}

export class UpdateStaffMemberDto {
  @ValidateIf((_, v) => v !== undefined)
  @IsObject()
  permissions?: Record<string, boolean>;

  @ValidateIf((_, v) => v !== undefined)
  @IsBoolean()
  isActive?: boolean;
}
