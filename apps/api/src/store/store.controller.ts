import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  Patch,
  Query,
  Req,
} from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import type { ApiSuccessEnvelope } from '@kltn/contracts/sse-events';
import { randomUUID } from 'node:crypto';
import type { RequestWithCorrelationId } from '../common/correlation-id.middleware.js';
import { UpdateStoreConfigDto } from './store.dto.js';
import { type PublicStoreConfig, StoreService } from './store.service.js';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@ApiTags('Storefront')
@Controller('store')
export class StoreController {
  constructor(private readonly storeService: StoreService) {}

  @Get('config')
  @ApiOperation({ summary: 'Lấy Theme JSONB & cấu hình công khai của cửa hàng (UC-09, SCR-03)' })
  @ApiHeader({ name: 'X-Tenant-Slug', required: false, example: 'urban-basic' })
  @ApiQuery({ name: 'slug', required: false, example: 'urban-basic' })
  async getPublicConfig(
    @Headers('x-tenant-slug') headerSlug: string | undefined,
    @Query('slug') querySlug: string | undefined,
    @Req() req: RequestWithCorrelationId,
  ): Promise<ApiSuccessEnvelope<PublicStoreConfig>> {
    const data = await this.storeService.getPublicStoreConfig(headerSlug ?? querySlug);
    return {
      success: true,
      data,
      correlationId: req.correlationId ?? randomUUID(),
    };
  }

  @Patch('config')
  @ApiOperation({ summary: 'Cập nhật Theme JSONB và thông tin cửa hàng theo Tenant RLS (UC-09)' })
  @ApiHeader({ name: 'X-Tenant-Id', required: true })
  async updateConfig(
    @Headers('x-tenant-id') tenantId: string | undefined,
    @Headers('x-actor-id') actorId: string | undefined,
    @Body() dto: UpdateStoreConfigDto,
    @Req() req: RequestWithCorrelationId,
  ): Promise<ApiSuccessEnvelope<PublicStoreConfig>> {
    if (!tenantId || !UUID_REGEX.test(tenantId)) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Header X-Tenant-Id phải là UUID hợp lệ.',
      });
    }

    const data = await this.storeService.updateStoreConfig(tenantId, dto, actorId);
    return {
      success: true,
      data,
      correlationId: req.correlationId ?? randomUUID(),
    };
  }
}
