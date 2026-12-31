import { Module } from '@nestjs/common';
import { StoreModule } from '../store/store.module.js';
import { CatalogService } from './catalog.service.js';
import { MerchantCatalogController } from './merchant-catalog.controller.js';
import { MerchantDashboardController } from './merchant-dashboard.controller.js';
import { MerchantDashboardService } from './merchant-dashboard.service.js';
import {
  MerchantMediaController,
  PublicCatalogMediaController,
} from './merchant-media.controller.js';
import { StorefrontController } from './storefront.controller.js';

/** Owner: Trương Huy Đồng — Categories, Products, SKU variants & Merchant Dashboard (SCR-11..14, 17) */
@Module({
  imports: [StoreModule],
  controllers: [
    StorefrontController,
    MerchantCatalogController,
    MerchantDashboardController,
    MerchantMediaController,
    PublicCatalogMediaController,
  ],
  providers: [CatalogService, MerchantDashboardService],
  exports: [CatalogService, MerchantDashboardService],
})
export class CatalogModule {}
