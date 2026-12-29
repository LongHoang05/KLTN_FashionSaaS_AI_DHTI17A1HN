import { Module } from '@nestjs/common';
import { OrdersController } from './orders.controller.js';
import { OrdersService } from './orders.service.js';

/** Owner: Trương Huy Đồng — Merchant order workflow, reconciliation & size exchange (SCR-15, UC-22, 23) */
@Module({
  controllers: [OrdersController],
  providers: [OrdersService],
  exports: [OrdersService],
})
export class OrdersModule {}
