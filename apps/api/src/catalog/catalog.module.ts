import { Module } from '@nestjs/common';
import { StoreModule } from '../store/store.module.js';
import { CatalogService } from './catalog.service.js';
import { MerchantCatalogController } from './merchant-catalog.controller.js';
import { StorefrontController } from './storefront.controller.js';

/** Owner: Trương Huy Đồng — Categories, Products, SKU variants & Storefront Catalog (UC-11..13, 16) */
@Module({
  imports: [StoreModule],
  controllers: [StorefrontController, MerchantCatalogController],
  providers: [CatalogService],
  exports: [CatalogService],
})
export class CatalogModule {}
