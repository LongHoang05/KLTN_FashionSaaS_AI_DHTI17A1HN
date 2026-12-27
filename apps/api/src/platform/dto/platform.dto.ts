import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';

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
