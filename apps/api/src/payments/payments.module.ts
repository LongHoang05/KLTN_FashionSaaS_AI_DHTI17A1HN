import { Module } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { PaymentEventsBus } from './payment-events.bus.js';
import { PaymentsController } from './payments.controller.js';
import { PaymentsService } from './payments.service.js';

/** Owner: Nguyễn Hoàng Long — VietQR Quicklink SVG-first & SePay HMAC raw-body webhook + SSE (UC-21) */
@Module({
  controllers: [PaymentsController],
  providers: [PaymentsService, PaymentEventsBus, JwtAuthGuard],
  exports: [PaymentsService, PaymentEventsBus],
})
export class PaymentsModule {}
