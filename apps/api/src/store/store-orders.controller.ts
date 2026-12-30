import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import type { ApiSuccessEnvelope } from '@kltn/contracts/sse-events';
import { randomUUID } from 'node:crypto';
import type { AuthenticatedRequest } from '../auth/auth.types.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { CancelCustomerOrderDto, CreateCustomerOrderDto } from './store.dto.js';
import {
  type CreatedCustomerOrderResult,
  type CustomerOrderListItem,
  StoreOrdersService,
} from './store-orders.service.js';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@ApiTags('Orders & Payments')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('orders')
export class StoreOrdersController {
  constructor(private readonly storeOrdersService: StoreOrdersService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Tạo đơn PENDING, áp tối đa 1 voucher, giữ tồn TTL 15p & sinh VietQR SVG (UC-20, 21)',
  })
  @ApiHeader({ name: 'X-Tenant-Slug', required: true, example: 'urban-basic' })
  async createOrder(
    @Headers('x-tenant-slug') tenantSlug: string | undefined,
    @Body() dto: CreateCustomerOrderDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<ApiSuccessEnvelope<CreatedCustomerOrderResult>> {
    const userId = req.user?.sub;
    if (!userId) {
      throw new UnauthorizedException({
        code: 'UNAUTHORIZED',
        message: 'Vui lòng đăng nhập tài khoản khách hàng để đặt hàng.',
      });
    }

    const data = await this.storeOrdersService.createOrder(
      tenantSlug ?? req.tenantSlug,
      userId,
      dto,
    );
    return {
      success: true,
      data,
      correlationId: req.correlationId ?? randomUUID(),
    };
  }

  @Get()
  @ApiOperation({ summary: 'Lịch sử đơn hàng cá nhân của Customer hiện tại (UC-22, SCR-08)' })
  @ApiHeader({ name: 'X-Tenant-Slug', required: true, example: 'urban-basic' })
  async listOrders(
    @Headers('x-tenant-slug') tenantSlug: string | undefined,
    @Req() req: AuthenticatedRequest,
  ): Promise<ApiSuccessEnvelope<CustomerOrderListItem[]>> {
    const userId = req.user?.sub;
    if (!userId) {
      throw new UnauthorizedException({
        code: 'UNAUTHORIZED',
        message: 'Vui lòng đăng nhập tài khoản khách hàng để xem đơn hàng.',
      });
    }

    const data = await this.storeOrdersService.listCustomerOrders(
      tenantSlug ?? req.tenantSlug,
      userId,
    );
    return {
      success: true,
      data,
      correlationId: req.correlationId ?? randomUUID(),
    };
  }

  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Hủy đơn PENDING (nhả giữ kho + hoàn voucher) (UC-23)' })
  @ApiHeader({ name: 'X-Tenant-Slug', required: true, example: 'urban-basic' })
  @ApiParam({ name: 'id', description: 'UUID đơn hàng' })
  async cancelOrder(
    @Headers('x-tenant-slug') tenantSlug: string | undefined,
    @Param('id') orderId: string,
    @Body() body: CancelCustomerOrderDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<ApiSuccessEnvelope<{ orderId: string; orderCode: string; status: string }>> {
    const userId = req.user?.sub;
    if (!userId) {
      throw new UnauthorizedException({
        code: 'UNAUTHORIZED',
        message: 'Vui lòng đăng nhập tài khoản khách hàng.',
      });
    }
    if (!UUID_REGEX.test(orderId)) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'orderId phải là UUID hợp lệ.',
      });
    }

    const data = await this.storeOrdersService.cancelCustomerOrder(
      tenantSlug ?? req.tenantSlug,
      userId,
      orderId,
      body?.reason,
    );
    return {
      success: true,
      data,
      correlationId: req.correlationId ?? randomUUID(),
    };
  }
}
