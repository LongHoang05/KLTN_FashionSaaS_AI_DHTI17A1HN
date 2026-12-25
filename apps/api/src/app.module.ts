import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { AuthModule } from './auth/auth.module.js';
import { CatalogModule } from './catalog/catalog.module.js';
import { CorrelationIdMiddleware } from './common/correlation-id.middleware.js';
import { PrismaTenantModule } from './common/prisma-tenant.module.js';
import { CouponsModule } from './coupons/coupons.module.js';
import { HealthModule } from './health/health.module.js';
import { InventoryModule } from './inventory/inventory.module.js';
import { OrdersModule } from './orders/orders.module.js';
import { PaymentsModule } from './payments/payments.module.js';
import { PlatformModule } from './platform/platform.module.js';
import { StoreModule } from './store/store.module.js';
import { TenantsModule } from './tenants/tenants.module.js';

/**
 * HOTSPOT FILE — All 9 domain modules are pre-wired in Phase 0 to prevent merge conflicts:
 * - [Long]: AuthModule, TenantsModule, OrdersModule, InventoryModule, PaymentsModule
 * - [Đồng]: StoreModule, CatalogModule, CouponsModule, PlatformModule
 */
@Module({
  imports: [
    PrismaTenantModule,
    HealthModule,
    // [Long]
    AuthModule,
    TenantsModule,
    OrdersModule,
    InventoryModule,
    PaymentsModule,
    // [Đồng]
    StoreModule,
    CatalogModule,
    CouponsModule,
    PlatformModule,
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(CorrelationIdMiddleware).forRoutes('{*path}');
  }
}
