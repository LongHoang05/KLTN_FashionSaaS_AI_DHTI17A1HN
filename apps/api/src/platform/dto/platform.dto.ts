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
