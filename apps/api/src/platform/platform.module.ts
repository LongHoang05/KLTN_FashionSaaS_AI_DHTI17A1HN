import { Module } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { PlatformController } from './platform.controller.js';
import { PlatformService } from './platform.service.js';

/** Owner: Nguyễn Hoàng Long — Cổng 1 Super Admin platform overview, tenants & ai_usage_logs (UC-07, 08, 35) */
@Module({
  controllers: [PlatformController],
  providers: [PlatformService, JwtAuthGuard, RolesGuard],
  exports: [PlatformService],
})
export class PlatformModule {}
