import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsInt,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';

export class CreateTenantByAdminDto {
  @ApiProperty({ example: 'Linen Atelier' })
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  shopName!: string;

  @ApiProperty({ example: 'linen-atelier' })
  @IsString()
  @MinLength(3)
  @MaxLength(63)
  @Matches(/^[a-z0-9-]+$/, { message: 'Slug chỉ gồm chữ thường, số và dấu gạch ngang' })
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

  @ApiProperty({ example: 'owner@linen-atelier.vn' })
  @IsEmail()
  @MaxLength(190)
  email!: string;

  @ApiProperty({ example: 'ShopPass2026' })
  @IsString()
  @MinLength(8, { message: 'Mật khẩu tối thiểu 8 ký tự' })
  @MaxLength(128)
  @Matches(/^(?=.*[A-Za-z])(?=.*\d).+$/, {
    message: 'Mật khẩu phải gồm cả chữ cái và chữ số',
  })
  password!: string;

  @ApiProperty({ enum: ['FREE', 'PRO'], default: 'PRO' })
  @IsIn(['FREE', 'PRO'])
  planCode!: 'FREE' | 'PRO';
}

export class UpdateTenantStatusDto {
  @ApiProperty({ enum: ['ACTIVE', 'SUSPENDED'] })
  @IsIn(['ACTIVE', 'SUSPENDED'])
  status!: 'ACTIVE' | 'SUSPENDED';

  @ApiProperty({ example: 'Vi phạm chính sách nội dung hoặc tạm ngưng theo yêu cầu kiểm tra' })
  @IsString()
  @MinLength(5, { message: 'Vui lòng nhập lý do tối thiểu 5 ký tự' })
  @MaxLength(500)
  reason!: string;
}

export class UpdateTenantPlanDto {
  @ApiProperty({ enum: ['FREE', 'PRO'] })
  @IsIn(['FREE', 'PRO'])
  planCode!: 'FREE' | 'PRO';

  @ApiProperty({ example: 'Nâng cấp gói PRO theo yêu cầu chủ cửa hàng' })
  @IsString()
  @MinLength(3, { message: 'Vui lòng nhập lý do cập nhật gói' })
  @MaxLength(500)
  reason!: string;

  @ApiPropertyOptional({ default: false })
  @ValidateIf((_, value) => value !== undefined)
  @IsBoolean()
  resetUsage?: boolean;
}

export class QueryTenantsDto {
  @ApiPropertyOptional()
  @ValidateIf((_, value) => value !== undefined && value !== '')
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({ enum: ['PROVISIONING', 'ACTIVE', 'SUSPENDED'] })
  @ValidateIf((_, value) => value !== undefined && value !== '')
  @IsIn(['PROVISIONING', 'ACTIVE', 'SUSPENDED'])
  status?: 'PROVISIONING' | 'ACTIVE' | 'SUSPENDED';
}

export class QueryAiUsageLogsDto {
  @ApiPropertyOptional()
  @ValidateIf((_, value) => value !== undefined && value !== '')
  @IsUUID()
  tenantId?: string;

  @ApiPropertyOptional({
    enum: ['STYLIST', 'EMBED', 'VTON'],
  })
  @ValidateIf((_, value) => value !== undefined && value !== '')
  @IsIn(['STYLIST', 'EMBED', 'VTON'])
  featureType?: 'STYLIST' | 'EMBED' | 'VTON';

  @ApiPropertyOptional()
  @ValidateIf((_, value) => value !== undefined && value !== '')
  @IsString()
  @MaxLength(32)
  status?: string;

  @ApiPropertyOptional({ default: 1 })
  @ValidateIf((_, value) => value !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ default: 25 })
  @ValidateIf((_, value) => value !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class UpdatePlanDto {
  @ApiPropertyOptional({ example: 'Gói Chuyên nghiệp (PRO)' })
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name?: string;

  @ApiPropertyOptional({ example: 500 })
  @ValidateIf((_, value) => value !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(0)
  maxProducts?: number;

  @ApiPropertyOptional({ example: 10 })
  @ValidateIf((_, value) => value !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(0)
  maxStaff?: number;

  @ApiPropertyOptional({ example: 200 })
  @ValidateIf((_, value) => value !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(0)
  maxVtonMonthly?: number;

  @ApiPropertyOptional({ example: 12000 })
  @ValidateIf((_, value) => value !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(0)
  maxGpuSeconds?: number;

  @ApiPropertyOptional({ example: 1000000 })
  @ValidateIf((_, value) => value !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(0)
  maxLlmTokens?: number;

  @ApiPropertyOptional({ example: 299000 })
  @ValidateIf((_, value) => value !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(0)
  priceVndMonth?: number;

  @ApiProperty({ example: 'Điều chỉnh định mức VTON theo dung lượng GPU mới' })
  @IsString()
  @MinLength(3)
  @MaxLength(500)
  reason!: string;
}

export class CancelVtonJobDto {
  @ApiProperty({ example: 'Job treo quá 90s do OOM GPU, hủy và hoàn quota' })
  @IsString()
  @MinLength(5, { message: 'Vui lòng nhập lý do hủy job tối thiểu 5 ký tự' })
  @MaxLength(500)
  reason!: string;
}

export class ResetOwnerPasswordDto {
  @ApiProperty({ example: 'TempPass2026' })
  @IsString()
  @MinLength(8, { message: 'Mật khẩu mới tối thiểu 8 ký tự' })
  @MaxLength(128)
  @Matches(/^(?=.*[A-Za-z])(?=.*\d).+$/, {
    message: 'Mật khẩu phải gồm cả chữ cái và chữ số',
  })
  newPassword!: string;

  @ApiProperty({ example: 'Chủ cửa hàng yêu cầu cấp lại mật khẩu qua hotline' })
  @IsString()
  @MinLength(5, { message: 'Vui lòng nhập lý do tối thiểu 5 ký tự' })
  @MaxLength(500)
  reason!: string;
}

export class RenewSubscriptionDto {
  @ApiProperty({ enum: [1, 3, 6, 12], default: 1, example: 1 })
  @Type(() => Number)
  @IsInt()
  @IsIn([1, 3, 6, 12], { message: 'Chu kỳ gia hạn hỗ trợ 1, 3, 6 hoặc 12 tháng' })
  months!: 1 | 3 | 6 | 12;

  @ApiPropertyOptional({ default: true })
  @ValidateIf((_, value) => value !== undefined)
  @IsBoolean()
  resetUsage?: boolean;

  @ApiProperty({ example: 'Đã xác nhận chuyển khoản gia hạn gói PRO 1 tháng' })
  @IsString()
  @MinLength(5, { message: 'Vui lòng nhập ghi chú gia hạn tối thiểu 5 ký tự' })
  @MaxLength(500)
  reason!: string;
}

export class UpdateTenantThemeDto {
  @ApiProperty({ example: '#18181B' })
  @IsString()
  @Matches(/^#[0-9A-Fa-f]{6}$/, { message: 'Màu chủ đạo phải ở định dạng HEX (#RRGGBB)' })
  colorPrimary!: string;

  @ApiProperty({ example: '#0F766E' })
  @IsString()
  @Matches(/^#[0-9A-Fa-f]{6}$/, { message: 'Màu nhấn phải ở định dạng HEX (#RRGGBB)' })
  colorAccent!: string;

  @ApiProperty({ example: '#FFFFFF' })
  @IsString()
  @Matches(/^#[0-9A-Fa-f]{6}$/, { message: 'Màu nền phải ở định dạng HEX (#RRGGBB)' })
  colorSurface!: string;

  @ApiPropertyOptional({ enum: ['Be Vietnam Pro', 'Inter', 'Space Grotesk'] })
  @ValidateIf((_, value) => value !== undefined && value !== '')
  @IsIn(['Be Vietnam Pro', 'Inter', 'Space Grotesk'])
  fontFamily?: 'Be Vietnam Pro' | 'Inter' | 'Space Grotesk';

  @ApiPropertyOptional({ example: 'Tối giản cho ngày làm việc.' })
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MaxLength(140)
  heroHeadline?: string;

  @ApiPropertyOptional({ example: '/images/storefront/hero-editorial.jpg' })
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MaxLength(500)
  bannerUrl?: string;

  @ApiPropertyOptional({ example: '' })
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MaxLength(500)
  logoUrl?: string;

  @ApiPropertyOptional({
    description: 'Custom CSS riêng cho từng cửa hàng (tối đa 32KB, lưu trong tenants.theme_config.custom_css)',
    example: ':root { --color-primary: #1B365D; }',
  })
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MaxLength(32768, { message: 'File CSS tùy chỉnh tối đa 32KB (32.768 ký tự)' })
  customCss?: string;

  @ApiPropertyOptional({ example: 'urban-basic-override.css' })
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MaxLength(120)
  customCssFilename?: string;

  @ApiProperty({ example: 'Hỗ trợ chủ cửa hàng đổi màu thương hiệu theo yêu cầu qua hotline' })
  @IsString()
  @MinLength(5, { message: 'Vui lòng nhập lý do hỗ trợ tối thiểu 5 ký tự' })
  @MaxLength(500)
  reason!: string;
}
