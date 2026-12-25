import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { TenantContextGuard } from './tenant-context.guard.js';
import { TenantsController } from './tenants.controller.js';
import { TenantsService } from './tenants.service.js';

/** Owner: Nguyễn Hoàng Long — Tenant onboarding, RLS seed & context guard (UC-05, SCR-01/03) */
@Module({
  imports: [AuthModule],
  controllers: [TenantsController],
  providers: [TenantsService, TenantContextGuard],
  exports: [TenantsService, TenantContextGuard],
})
export class TenantsModule {}
