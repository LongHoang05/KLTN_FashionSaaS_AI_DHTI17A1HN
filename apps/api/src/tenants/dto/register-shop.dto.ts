import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsIn,
  IsString,
  Matches,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';
import type { ThemePresetKey } from '../tenant-presets.js';

export class RegisterShopDto {
  @ApiProperty({ example: 'Urban Basic', minLength: 2, maxLength: 150 })
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  shopName!: string;

  @ApiProperty({ example: 'urban-basic', minLength: 3, maxLength: 63 })
  @IsString()
  @MinLength(3)
  @MaxLength(63)
  @Matches(/^[a-z0-9-]+$/, { message: 'Slug chỉ được chứa chữ thường, số và dấu gạch ngang' })
  slug!: string;

  @ApiProperty({ example: 'Nguyễn Chủ Shop' })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  fullName!: string;

  @ApiProperty({ example: '0912345678' })
  @IsString()
  @Matches(/^[0-9+\-\s]{9,20}$/, { message: 'Số điện thoại không hợp lệ' })
  phone!: string;

  @ApiProperty({ example: 'owner@myshop.local' })
  @IsEmail()
  @MaxLength(190)
  email!: string;

  @ApiProperty({ example: 'MatKhau123', minLength: 8 })
  @IsString()
  @MinLength(8, { message: 'Mật khẩu phải có ít nhất 8 ký tự' })
  @MaxLength(128)
  @Matches(/^(?=.*[A-Za-z])(?=.*\d).+$/, {
    message: 'Mật khẩu phải bao gồm cả chữ cái và chữ số',
  })
  password!: string;

  @ApiPropertyOptional({
    enum: ['minimal_navy', 'street_red', 'earth_beige'],
    default: 'minimal_navy',
  })
  @ValidateIf((_, value) => value !== undefined)
  @IsIn(['minimal_navy', 'street_red', 'earth_beige'])
  themePreset?: ThemePresetKey;
}
