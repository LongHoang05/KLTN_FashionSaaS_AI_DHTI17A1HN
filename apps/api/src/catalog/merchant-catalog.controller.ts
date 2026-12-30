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
import {
  CreateCategoryDto,
  CreateMerchantProductDto,
  CreateVariantInputDto,
  UpdateMerchantProductDto,
} from './catalog.dto.js';
import { CatalogService } from './catalog.service.js';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function assertTenantUuid(tenantId: string | undefined): string {
  if (!tenantId || !UUID_REGEX.test(tenantId)) {
    throw new BadRequestException({
      code: 'VALIDATION_ERROR',
      message: 'Header X-Tenant-Id phải là UUID hợp lệ.',
    });
  }
  return tenantId;
}

function assertUuidParam(value: string, label: string): string {
  if (!UUID_REGEX.test(value)) {
    throw new BadRequestException({
      code: 'VALIDATION_ERROR',
      message: `Tham số ${label} phải là UUID hợp lệ.`,
    });
  }
  return value;
}

@ApiTags('Merchant Dashboard')
@Controller('merchant')
export class MerchantCatalogController {
  constructor(private readonly catalogService: CatalogService) {}

  @Get('categories')
  @ApiOperation({ summary: 'Danh sách danh mục 2 cấp của cửa hàng (UC-11)' })
  @ApiHeader({ name: 'X-Tenant-Id', required: true })
  async listCategories(
    @Headers('x-tenant-id') tenantIdHeader: string | undefined,
    @Req() req: RequestWithCorrelationId,
  ): Promise<ApiSuccessEnvelope<unknown>> {
    const tenantId = assertTenantUuid(tenantIdHeader);
    const data = await this.catalogService.listMerchantCategories(tenantId);
    return {
      success: true,
      data,
      correlationId: req.correlationId ?? randomUUID(),
    };
  }

  @Post('categories')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Tạo danh mục sản phẩm (tối đa 2 cấp) (UC-11)' })
  @ApiHeader({ name: 'X-Tenant-Id', required: true })
  async createCategory(
    @Headers('x-tenant-id') tenantIdHeader: string | undefined,
    @Body() dto: CreateCategoryDto,
    @Req() req: RequestWithCorrelationId,
  ): Promise<ApiSuccessEnvelope<unknown>> {
    const tenantId = assertTenantUuid(tenantIdHeader);
    const data = await this.catalogService.createMerchantCategory(tenantId, dto);
    return {
      success: true,
      data,
      correlationId: req.correlationId ?? randomUUID(),
    };
  }

  @Get('products')
  @ApiOperation({ summary: 'Danh sách sản phẩm & biến thể SKU trong Merchant Dashboard (UC-12, 13)' })
  @ApiHeader({ name: 'X-Tenant-Id', required: true })
  async listProducts(
    @Headers('x-tenant-id') tenantIdHeader: string | undefined,
    @Req() req: RequestWithCorrelationId,
  ): Promise<ApiSuccessEnvelope<unknown>> {
    const tenantId = assertTenantUuid(tenantIdHeader);
    const data = await this.catalogService.listMerchantProducts(tenantId);
    return {
      success: true,
      data,
      correlationId: req.correlationId ?? randomUUID(),
    };
  }

  @Post('products')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Tạo sản phẩm cha & biến thể SKU ban đầu (UC-12, 13)' })
  @ApiHeader({ name: 'X-Tenant-Id', required: true })
  async createProduct(
    @Headers('x-tenant-id') tenantIdHeader: string | undefined,
    @Body() dto: CreateMerchantProductDto,
    @Req() req: RequestWithCorrelationId,
  ): Promise<ApiSuccessEnvelope<unknown>> {
    const tenantId = assertTenantUuid(tenantIdHeader);
    const data = await this.catalogService.createMerchantProduct(tenantId, dto);
    return {
      success: true,
      data,
      correlationId: req.correlationId ?? randomUUID(),
    };
  }

  @Patch('products/:id')
  @ApiOperation({ summary: 'Cập nhật thông tin sản phẩm, trạng thái hoặc bảng size (UC-12, 13)' })
  @ApiHeader({ name: 'X-Tenant-Id', required: true })
  async updateProduct(
    @Headers('x-tenant-id') tenantIdHeader: string | undefined,
    @Param('id') rawProductId: string,
    @Body() dto: UpdateMerchantProductDto,
    @Req() req: RequestWithCorrelationId,
  ): Promise<ApiSuccessEnvelope<unknown>> {
    const tenantId = assertTenantUuid(tenantIdHeader);
    const productId = assertUuidParam(rawProductId, 'id');
    const data = await this.catalogService.updateMerchantProduct(tenantId, productId, dto);
    return {
      success: true,
      data,
      correlationId: req.correlationId ?? randomUUID(),
    };
  }

  @Post('products/:id/variants')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Thêm biến thể SKU (màu, size, giá, tồn kho) cho sản phẩm (UC-13)' })
  @ApiHeader({ name: 'X-Tenant-Id', required: true })
  async addVariant(
    @Headers('x-tenant-id') tenantIdHeader: string | undefined,
    @Param('id') rawProductId: string,
    @Body() dto: CreateVariantInputDto,
    @Req() req: RequestWithCorrelationId,
  ): Promise<ApiSuccessEnvelope<unknown>> {
    const tenantId = assertTenantUuid(tenantIdHeader);
    const productId = assertUuidParam(rawProductId, 'id');
    const data = await this.catalogService.addProductVariant(tenantId, productId, dto);
    return {
      success: true,
      data,
      correlationId: req.correlationId ?? randomUUID(),
    };
  }
}
