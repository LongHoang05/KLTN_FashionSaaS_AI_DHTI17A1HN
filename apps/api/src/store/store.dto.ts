import { Type } from 'class-transformer';
import {
  IsArray,
  IsEnum,
  IsHexColor,
  IsNotEmpty,
  IsString,
  MaxLength,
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
