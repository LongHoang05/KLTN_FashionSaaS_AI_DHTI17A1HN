import { Module } from '@nestjs/common';
import { ConsentsController } from './consents.controller.js';
import { StoreOrdersController } from './store-orders.controller.js';
import { StoreOrdersService } from './store-orders.service.js';
import { StoreController } from './store.controller.js';
import { StoreService } from './store.service.js';

/** Store settings, Theme JSONB, Consent logs & Customer checkout/orders (UC-09, 10, 20..22, 32) */
@Module({
  controllers: [StoreController, ConsentsController, StoreOrdersController],
  providers: [StoreService, StoreOrdersService],
  exports: [StoreService, StoreOrdersService],
})
export class StoreModule {}
