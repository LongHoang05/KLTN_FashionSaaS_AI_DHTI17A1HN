import { Controller, Get, Headers, Param, Query, Req } from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import type { ApiSuccessEnvelope } from '@kltn/contracts/sse-events';
import { randomUUID } from 'node:crypto';
import type { RequestWithCorrelationId } from '../common/correlation-id.middleware.js';
import { ListStorefrontProductsQueryDto } from './catalog.dto.js';
import {
  CatalogService,
  type StorefrontCategoryItem,
  type StorefrontProductDetail,
  type StorefrontProductSummary,
} from './catalog.service.js';

@ApiTags('Storefront')
@Controller('storefront')
export class StorefrontController {
  constructor(private readonly catalogService: CatalogService) {}

  @Get('categories')
  @ApiOperation({ summary: 'Danh sách danh mục công khai theo Tenant (UC-16)' })
  @ApiHeader({ name: 'X-Tenant-Slug', required: false, example: 'urban-basic' })
  async listCategories(
    @Headers('x-tenant-slug') headerSlug: string | undefined,
    @Query('slug') querySlug: string | undefined,
    @Req() req: RequestWithCorrelationId,
  ): Promise<ApiSuccessEnvelope<StorefrontCategoryItem[]>> {
    const result = await this.catalogService.listStorefrontCategories(headerSlug ?? querySlug);
    return {
      success: true,
      data: result.items,
      meta: {
        page: 1,
        limit: result.items.length,
        total: result.items.length,
        tenantId: result.tenantId,
      },
      correlationId: req.correlationId ?? randomUUID(),
    };
  }

  @Get('products')
  @ApiOperation({ summary: 'Duyệt, lọc & sắp xếp sản phẩm ACTIVE theo Tenant (UC-16)' })
  @ApiHeader({ name: 'X-Tenant-Slug', required: false, example: 'urban-basic' })
  async listProducts(
    @Headers('x-tenant-slug') headerSlug: string | undefined,
    @Query() query: ListStorefrontProductsQueryDto,
    @Req() req: RequestWithCorrelationId,
  ): Promise<ApiSuccessEnvelope<StorefrontProductSummary[]>> {
    const result = await this.catalogService.listStorefrontProducts(headerSlug, query);
    return {
      success: true,
      data: result.items,
      meta: {
        page: result.page,
        limit: result.limit,
        total: result.total,
        tenantId: result.tenantId,
      },
      correlationId: req.correlationId ?? randomUUID(),
    };
  }

  @Get('products/:slug')
  @ApiOperation({
    summary: 'Chi tiết PDP, biến thể SKU, size_chart_json & khối Phối cùng còn tồn (UC-16, 17)',
  })
  @ApiHeader({ name: 'X-Tenant-Slug', required: false, example: 'urban-basic' })
  @ApiParam({ name: 'slug', example: 'ao-so-mi-linen-trang' })
  async getProductDetail(
    @Headers('x-tenant-slug') headerSlug: string | undefined,
    @Query('tenantSlug') queryTenantSlug: string | undefined,
    @Param('slug') productSlug: string,
    @Req() req: RequestWithCorrelationId,
  ): Promise<ApiSuccessEnvelope<StorefrontProductDetail>> {
    const result = await this.catalogService.getStorefrontProductDetail(
      headerSlug ?? queryTenantSlug,
      productSlug,
    );
    return {
      success: true,
      data: result.product,
      meta: {
        page: 1,
        limit: 1,
        total: 1,
        tenantId: result.tenantId,
      },
      correlationId: req.correlationId ?? randomUUID(),
    };
  }
}
