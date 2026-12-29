import { Module } from '@nestjs/common';
import { MerchantCouponsController, PublicCouponsController } from './coupons.controller.js';
import { CouponsService } from './coupons.service.js';

/** Owner: Trương Huy Đồng — Vouchers & AI public flag (SCR-16, UC-19) */
@Module({
  controllers: [MerchantCouponsController, PublicCouponsController],
  providers: [CouponsService],
  exports: [CouponsService],
})
export class CouponsModule {}
