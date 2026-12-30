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
  Query,
  Req,
} from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import type { ApiSuccessEnvelope } from '@kltn/contracts/sse-events';
import { OrderStatus } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import type { RequestWithCorrelationId } from '../common/correlation-id.middleware.js';
import {
  CancelOrderDto,
  ReconcileOrderDto,
  ReviewExchangeRequestDto,
  UpdateOrderStatusDto,
} from './orders.dto.js';
import { OrdersService } from './orders.service.js';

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
@Controller('merchant')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get('orders')
  @ApiOperation({ summary: 'Danh sách đơn hàng của cửa hàng (SCR-15, UC-22)' })
  @ApiHeader({ name: 'X-Tenant-Id', required: true })
  @ApiQuery({ name: 'status', required: false, enum: OrderStatus })
  async listOrders(
    @Headers('x-tenant-id') tenantIdHeader: string | undefined,
    @Query('status') status: OrderStatus | undefined,
    @Req() req: RequestWithCorrelationId,
  ): Promise<ApiSuccessEnvelope<unknown>> {
    const tenantId = requireTenantUuid(tenantIdHeader);
    const data = await this.ordersService.listMerchantOrders(tenantId, status);
    return {
      success: true,
      data,
      correlationId: req.correlationId ?? randomUUID(),
    };
  }

  @Patch('orders/:id/status')
  @ApiOperation({ summary: 'Chuyển trạng thái đơn đúng SM-03 (PAID->PACKING->SHIPPING->COMPLETED)' })
  @ApiHeader({ name: 'X-Tenant-Id', required: true })
  async updateStatus(
    @Headers('x-tenant-id') tenantIdHeader: string | undefined,
    @Headers('x-actor-id') actorId: string | undefined,
    @Param('id') rawOrderId: string,
    @Body() dto: UpdateOrderStatusDto,
    @Req() req: RequestWithCorrelationId,
  ): Promise<ApiSuccessEnvelope<unknown>> {
    const tenantId = requireTenantUuid(tenantIdHeader);
    const orderId = requireUuidParam(rawOrderId, 'id');
    const data = await this.ordersService.updateOrderStatus(tenantId, orderId, dto, actorId);
    return {
      success: true,
      data,
      correlationId: req.correlationId ?? randomUUID(),
    };
  }

  @Post('orders/:id/cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Hủy đơn hàng, nhả giữ kho / hoàn kho & hoàn voucher (UC-23)' })
  @ApiHeader({ name: 'X-Tenant-Id', required: true })
  async cancelOrder(
    @Headers('x-tenant-id') tenantIdHeader: string | undefined,
    @Headers('x-actor-id') actorId: string | undefined,
    @Param('id') rawOrderId: string,
    @Body() dto: CancelOrderDto,
    @Req() req: RequestWithCorrelationId,
  ): Promise<ApiSuccessEnvelope<unknown>> {
    const tenantId = requireTenantUuid(tenantIdHeader);
    const orderId = requireUuidParam(rawOrderId, 'id');
    const data = await this.ordersService.cancelMerchantOrder(tenantId, orderId, dto, actorId);
    return {
      success: true,
      data,
      correlationId: req.correlationId ?? randomUUID(),
    };
  }

  @Post('orders/:id/reconcile')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Đối chiếu giao dịch PARTIAL_MISMATCH sang PAID (SCR-15)' })
  @ApiHeader({ name: 'X-Tenant-Id', required: true })
  async reconcileOrder(
    @Headers('x-tenant-id') tenantIdHeader: string | undefined,
    @Headers('x-actor-id') actorId: string | undefined,
    @Param('id') rawOrderId: string,
    @Body() dto: ReconcileOrderDto,
    @Req() req: RequestWithCorrelationId,
  ): Promise<ApiSuccessEnvelope<unknown>> {
    const tenantId = requireTenantUuid(tenantIdHeader);
    const orderId = requireUuidParam(rawOrderId, 'id');
    const data = await this.ordersService.reconcilePartialMismatch(tenantId, orderId, dto, actorId);
    return {
      success: true,
      data,
      correlationId: req.correlationId ?? randomUUID(),
    };
  }

  @Patch('exchange-requests/:id')
  @ApiOperation({ summary: 'Duyệt / từ chối yêu cầu đổi size <= 7 ngày (SCR-15, UC-23)' })
  @ApiHeader({ name: 'X-Tenant-Id', required: true })
  async reviewExchange(
    @Headers('x-tenant-id') tenantIdHeader: string | undefined,
    @Headers('x-actor-id') actorId: string | undefined,
    @Param('id') rawExchangeId: string,
    @Body() dto: ReviewExchangeRequestDto,
    @Req() req: RequestWithCorrelationId,
  ): Promise<ApiSuccessEnvelope<unknown>> {
    const tenantId = requireTenantUuid(tenantIdHeader);
    const exchangeId = requireUuidParam(rawExchangeId, 'id');
    const data = await this.ordersService.reviewExchangeRequest(tenantId, exchangeId, dto, actorId);
    return {
      success: true,
      data,
      correlationId: req.correlationId ?? randomUUID(),
    };
  }
}
