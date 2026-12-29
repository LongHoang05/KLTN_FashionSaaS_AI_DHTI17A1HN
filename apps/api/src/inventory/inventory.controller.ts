import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { ApiSuccessEnvelope } from '@kltn/contracts/sse-events';
import { randomUUID } from 'node:crypto';
import type { RequestWithCorrelationId } from '../common/correlation-id.middleware.js';
import { AdjustInventoryDto } from './inventory.dto.js';
import { InventoryService } from './inventory.service.js';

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

@ApiTags('Merchant Dashboard')
@Controller('merchant/inventory')
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  @Get()
  @ApiOperation({ summary: 'Danh sách tồn kho SKU & cảnh báo tồn thấp (SCR-17, UC-24)' })
  @ApiHeader({ name: 'X-Tenant-Id', required: true })
  async listInventory(
    @Headers('x-tenant-id') tenantIdHeader: string | undefined,
    @Req() req: RequestWithCorrelationId,
  ): Promise<ApiSuccessEnvelope<unknown>> {
    const tenantId = requireTenantUuid(tenantIdHeader);
    const data = await this.inventoryService.listMerchantInventory(tenantId);
    return {
      success: true,
      data,
      correlationId: req.correlationId ?? randomUUID(),
    };
  }

  @Get('transactions')
  @ApiOperation({ summary: 'Nhật ký nhập/xuất/kiểm kê kho bất biến (SCR-17, UC-24)' })
  @ApiHeader({ name: 'X-Tenant-Id', required: true })
  async listTransactions(
    @Headers('x-tenant-id') tenantIdHeader: string | undefined,
    @Query('limit') limit: string | undefined,
    @Req() req: RequestWithCorrelationId,
  ): Promise<ApiSuccessEnvelope<unknown>> {
    const tenantId = requireTenantUuid(tenantIdHeader);
    const parsedLimit = limit ? Number(limit) : 50;
    const data = await this.inventoryService.listInventoryTransactions(
      tenantId,
      Number.isFinite(parsedLimit) ? parsedLimit : 50,
    );
    return {
      success: true,
      data,
      correlationId: req.correlationId ?? randomUUID(),
    };
  }

  @Post('adjust')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Nhập kho hoặc kiểm kê điều chỉnh tồn (ghi sổ bất biến) (SCR-17, UC-24)' })
  @ApiHeader({ name: 'X-Tenant-Id', required: true })
  async adjustStock(
    @Headers('x-tenant-id') tenantIdHeader: string | undefined,
    @Headers('x-actor-id') actorId: string | undefined,
    @Body() dto: AdjustInventoryDto,
    @Req() req: RequestWithCorrelationId,
  ): Promise<ApiSuccessEnvelope<unknown>> {
    const tenantId = requireTenantUuid(tenantIdHeader);
    const data = await this.inventoryService.adjustStock(tenantId, dto, actorId);
    return {
      success: true,
      data,
      correlationId: req.correlationId ?? randomUUID(),
    };
  }
}
