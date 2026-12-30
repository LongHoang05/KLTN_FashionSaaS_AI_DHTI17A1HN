import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { ApiSuccessEnvelope } from '@kltn/contracts/sse-events';
import { randomUUID } from 'node:crypto';
import type { RequestWithCorrelationId } from '../common/correlation-id.middleware.js';
import { CreateCouponDto, UpdateCouponDto, ValidateCouponDto } from './coupons.dto.js';
import { CouponsService } from './coupons.service.js';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function requireTenantUuid(tenantId: string | undefined): string {
  if (!tenantId || !UUID_REGEX.test(tenantId)) {
    throw new BadRequestException({
      code: 'VALIDATION_ERROR',
      message: 'Header X-Tenant-Id phải là UUID hợp lệ.',
    });
  }
  return tenantId;
}

function requireUuidParam(value: string, label: string): string {
  if (!UUID_REGEX.test(value)) {
    throw new BadRequestException({
      code: 'VALIDATION_ERROR',
      message: `Tham số ${label} phải là UUID hợp lệ.`,
    });
  }
  return value;
}

@ApiTags('Merchant Dashboard')
@Controller('merchant/coupons')
export class MerchantCouponsController {
  constructor(private readonly couponsService: CouponsService) {}

  @Get()
  @ApiOperation({ summary: 'Danh sách voucher & cờ is_public_for_ai của cửa hàng (SCR-16, UC-19)' })
  @ApiHeader({ name: 'X-Tenant-Id', required: true })
  async listCoupons(
    @Headers('x-tenant-id') tenantIdHeader: string | undefined,
    @Req() req: RequestWithCorrelationId,
  ): Promise<ApiSuccessEnvelope<unknown>> {
    const tenantId = requireTenantUuid(tenantIdHeader);
    const data = await this.couponsService.listMerchantCoupons(tenantId);
    return {
      success: true,
      data,
      correlationId: req.correlationId ?? randomUUID(),
    };
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Tạo mới voucher & cấu hình cờ is_public_for_ai (SCR-16, UC-19)' })
  @ApiHeader({ name: 'X-Tenant-Id', required: true })
  async createCoupon(
    @Headers('x-tenant-id') tenantIdHeader: string | undefined,
    @Body() dto: CreateCouponDto,
    @Req() req: RequestWithCorrelationId,
  ): Promise<ApiSuccessEnvelope<unknown>> {
    const tenantId = requireTenantUuid(tenantIdHeader);
    const data = await this.couponsService.createMerchantCoupon(tenantId, dto);
    return {
      success: true,
      data,
      correlationId: req.correlationId ?? randomUUID(),
    };
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Cập nhật voucher hoặc bật/tắt cờ is_public_for_ai (SCR-16, UC-19)' })
  @ApiHeader({ name: 'X-Tenant-Id', required: true })
  async updateCoupon(
    @Headers('x-tenant-id') tenantIdHeader: string | undefined,
    @Param('id') rawCouponId: string,
    @Body() dto: UpdateCouponDto,
    @Req() req: RequestWithCorrelationId,
  ): Promise<ApiSuccessEnvelope<unknown>> {
    const tenantId = requireTenantUuid(tenantIdHeader);
    const couponId = requireUuidParam(rawCouponId, 'id');
    const data = await this.couponsService.updateMerchantCoupon(tenantId, couponId, dto);
    return {
      success: true,
      data,
      correlationId: req.correlationId ?? randomUUID(),
    };
  }
}

@ApiTags('Cart & Coupons')
@Controller('coupons')
export class PublicCouponsController {
  constructor(private readonly couponsService: CouponsService) {}

  @Post('validate')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Kiểm tra điều kiện & tính tiền giảm của 1 voucher (UC-19)' })
  @ApiHeader({ name: 'X-Tenant-Id', required: true })
  async validateCoupon(
    @Headers('x-tenant-id') tenantIdHeader: string | undefined,
    @Body() dto: ValidateCouponDto,
    @Req() req: RequestWithCorrelationId,
  ): Promise<ApiSuccessEnvelope<unknown>> {
    const tenantId = requireTenantUuid(tenantIdHeader);
    const data = await this.couponsService.validateCouponForTenant(tenantId, dto);
    return {
      success: true,
      data,
      correlationId: req.correlationId ?? randomUUID(),
    };
  }
}
