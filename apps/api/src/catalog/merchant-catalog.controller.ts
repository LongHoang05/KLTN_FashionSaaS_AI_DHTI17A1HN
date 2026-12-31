import {
  BadRequestException,
  Body,
  Controller,
  Delete,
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
  CreateProductImageDto,
  CreateVariantInputDto,
  UpdateMerchantProductDto,
  UpdateVariantInputDto,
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

  @Delete('products/:id')
  @ApiOperation({ summary: 'Xóa sản phẩm (hoặc Lưu trữ ARCHIVED nếu đã phát sinh đơn/sổ kho) (SCR-13)' })
  @ApiHeader({ name: 'X-Tenant-Id', required: true })
  async deleteProduct(
    @Headers('x-tenant-id') tenantIdHeader: string | undefined,
    @Param('id') rawProductId: string,
    @Req() req: RequestWithCorrelationId,
  ): Promise<ApiSuccessEnvelope<unknown>> {
    const tenantId = assertTenantUuid(tenantIdHeader);
    const productId = assertUuidParam(rawProductId, 'id');
    const data = await this.catalogService.deleteMerchantProduct(tenantId, productId);
    return {
      success: true,
      data,
      correlationId: req.correlationId ?? randomUUID(),
    };
  }

  @Delete('categories/:id')
  @ApiOperation({ summary: 'Xóa danh mục chưa có sản phẩm hoặc danh mục con (UC-11)' })
  @ApiHeader({ name: 'X-Tenant-Id', required: true })
  async deleteCategory(
    @Headers('x-tenant-id') tenantIdHeader: string | undefined,
    @Param('id') rawCategoryId: string,
    @Req() req: RequestWithCorrelationId,
  ): Promise<ApiSuccessEnvelope<unknown>> {
    const tenantId = assertTenantUuid(tenantIdHeader);
    const categoryId = assertUuidParam(rawCategoryId, 'id');
    const data = await this.catalogService.deleteMerchantCategory(tenantId, categoryId);
    return {
      success: true,
      data,
      correlationId: req.correlationId ?? randomUUID(),
    };
  }

  @Patch('variants/:variantId')
  @ApiOperation({ summary: 'Cập nhật biến thể SKU (mã SKU, màu, size, giá, ngưỡng tồn thấp) (SCR-13)' })
  @ApiHeader({ name: 'X-Tenant-Id', required: true })
  async updateVariant(
    @Headers('x-tenant-id') tenantIdHeader: string | undefined,
    @Param('variantId') rawVariantId: string,
    @Body() dto: UpdateVariantInputDto,
    @Req() req: RequestWithCorrelationId,
  ): Promise<ApiSuccessEnvelope<unknown>> {
    const tenantId = assertTenantUuid(tenantIdHeader);
    const variantId = assertUuidParam(rawVariantId, 'variantId');
    const data = await this.catalogService.updateProductVariant(tenantId, variantId, dto);
    return {
      success: true,
      data,
      correlationId: req.correlationId ?? randomUUID(),
    };
  }

  @Delete('variants/:variantId')
  @ApiOperation({ summary: 'Xóa biến thể SKU (hoặc ẩn nếu đã phát sinh đơn/sổ kho) (SCR-13)' })
  @ApiHeader({ name: 'X-Tenant-Id', required: true })
  async deleteVariant(
    @Headers('x-tenant-id') tenantIdHeader: string | undefined,
    @Param('variantId') rawVariantId: string,
    @Req() req: RequestWithCorrelationId,
  ): Promise<ApiSuccessEnvelope<unknown>> {
    const tenantId = assertTenantUuid(tenantIdHeader);
    const variantId = assertUuidParam(rawVariantId, 'variantId');
    const data = await this.catalogService.deleteProductVariant(tenantId, variantId);
    return {
      success: true,
      data,
      correlationId: req.correlationId ?? randomUUID(),
    };
  }

  @Post('products/:id/images')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Thêm ảnh sản phẩm & ghi nhận kết quả kiểm định OpenCV/MediaPipe (SCR-13)' })
  @ApiHeader({ name: 'X-Tenant-Id', required: true })
  async addImage(
    @Headers('x-tenant-id') tenantIdHeader: string | undefined,
    @Param('id') rawProductId: string,
    @Body() dto: CreateProductImageDto,
    @Req() req: RequestWithCorrelationId,
  ): Promise<ApiSuccessEnvelope<unknown>> {
    const tenantId = assertTenantUuid(tenantIdHeader);
    const productId = assertUuidParam(rawProductId, 'id');
    const data = await this.catalogService.addProductImage(tenantId, productId, dto);
    return {
      success: true,
      data,
      correlationId: req.correlationId ?? randomUUID(),
    };
  }

  @Delete('products/:id/images/:imageId')
  @ApiOperation({ summary: 'Xóa ảnh sản phẩm (SCR-13)' })
  @ApiHeader({ name: 'X-Tenant-Id', required: true })
  async deleteImage(
    @Headers('x-tenant-id') tenantIdHeader: string | undefined,
    @Param('id') rawProductId: string,
    @Param('imageId') rawImageId: string,
    @Req() req: RequestWithCorrelationId,
  ): Promise<ApiSuccessEnvelope<unknown>> {
    const tenantId = assertTenantUuid(tenantIdHeader);
    const productId = assertUuidParam(rawProductId, 'id');
    const imageId = assertUuidParam(rawImageId, 'imageId');
    const data = await this.catalogService.deleteProductImage(tenantId, productId, imageId);
    return {
      success: true,
      data,
      correlationId: req.correlationId ?? randomUUID(),
    };
  }
}
