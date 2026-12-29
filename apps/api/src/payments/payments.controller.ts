import {
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  type MessageEvent,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  Sse,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { ApiSuccessEnvelope } from '@kltn/contracts/sse-events';
import type { Request } from 'express';
import { Observable, from, switchMap } from 'rxjs';
import { CurrentUser, Public } from '../auth/auth.decorators.js';
import type { JwtUserPayload } from '../auth/auth.types.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { RequestWithCorrelationId } from '../common/correlation-id.middleware.js';
import { PaymentEventsBus } from './payment-events.bus.js';
import { PaymentsService, type OrderVietQrResponse } from './payments.service.js';

@Controller()
export class PaymentsController {
  constructor(
    private readonly paymentsService: PaymentsService,
    private readonly eventsBus: PaymentEventsBus,
  ) {}

  @Post('webhooks/sepay')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiTags('Webhooks')
  @ApiOperation({
    summary: 'Nhận biến động số dư SePay (Raw body HMAC-SHA256 / Apikey, Idempotent UNIQUE sepay_tx_id)',
  })
  async receiveSePayWebhook(
    @Req() req: Request,
    @Headers('authorization') authorization?: string,
    @Headers('x-sepay-signature') signature?: string,
    @Headers('x-sepay-timestamp') timestamp?: string,
  ): Promise<{ success: true }> {
    const rawBody = Buffer.isBuffer(req.body)
      ? req.body
      : Buffer.from(typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? {}), 'utf8');

    return this.paymentsService.handleSePayWebhook(rawBody, {
      authorization,
      signature,
      timestamp,
    });
  }

  @Get('payments/:orderId/vietqr')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiTags('Checkout & Orders')
  @ApiOperation({ summary: 'Lấy mã VietQR Quicklink SVG-first cho đơn hàng (UC-21)' })
  async getVietQr(
    @Param('orderId', ParseUUIDPipe) orderId: string,
    @CurrentUser() user: JwtUserPayload,
    @Req() req: RequestWithCorrelationId,
  ): Promise<ApiSuccessEnvelope<OrderVietQrResponse>> {
    const data = await this.paymentsService.getVietQrForOrder(orderId, user);
    return { success: true, data, correlationId: req.correlationId ?? '' };
  }

  @Sse('payments/:orderId/events')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiTags('Checkout & Orders')
  @ApiOperation({ summary: 'SSE cập nhật trạng thái thanh toán VietQR/SePay theo thời gian thực' })
  streamPaymentEvents(
    @Param('orderId', ParseUUIDPipe) orderId: string,
    @CurrentUser() user: JwtUserPayload,
  ): Observable<MessageEvent> {
    return from(this.paymentsService.getInitialSseEvent(orderId, user)).pipe(
      switchMap((initial) => this.eventsBus.subscribe(orderId, initial)),
    );
  }
}
