import { Module } from '@nestjs/common';
import { ConsentsController } from './consents.controller.js';
import { StoreController } from './store.controller.js';
import { StoreService } from './store.service.js';

/** Owner: Trương Huy Đồng — Store settings, Theme JSONB & Consent logs (UC-09, 10, 32) */
@Module({
  controllers: [StoreController, ConsentsController],
  providers: [StoreService],
  exports: [StoreService],
})
export class StoreModule {}
