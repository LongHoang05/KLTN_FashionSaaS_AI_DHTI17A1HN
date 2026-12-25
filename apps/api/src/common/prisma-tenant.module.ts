import { Global, Module } from '@nestjs/common';
import { PrismaTenantService } from './prisma-tenant.service.js';

@Global()
@Module({
  providers: [PrismaTenantService],
  exports: [PrismaTenantService],
})
export class PrismaTenantModule {}
