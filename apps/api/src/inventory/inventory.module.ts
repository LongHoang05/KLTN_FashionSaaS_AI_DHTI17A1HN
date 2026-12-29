import { Module } from '@nestjs/common';
import { InventoryController } from './inventory.controller.js';
import { InventoryService } from './inventory.service.js';

/** Owner: Trương Huy Đồng — Stock ledger, restock/stocktake & reservation TTL 15m (SCR-17, UC-24) */
@Module({
  controllers: [InventoryController],
  providers: [InventoryService],
  exports: [InventoryService],
})
export class InventoryModule {}
