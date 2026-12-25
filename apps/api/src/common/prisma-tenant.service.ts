import { Injectable, OnModuleDestroy, OnModuleInit, Optional } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Multi-tenant Prisma service enforcing PostgreSQL 16 FORCE RLS.
 *
 * INVARIANT (DOC-08):
 * - Runtime DATABASE_URL MUST use role `app_user` (NOBYPASSRLS).
 * - Every tenant-scoped DB query MUST execute through `runInTenant(tenantId, fn)`.
 * - Uses transaction-local `set_config('app.tenant_id', $1, true)` (equivalent to SET LOCAL).
 * - Session-level `SET app.tenant_id` is STRICTLY FORBIDDEN to prevent connection-pool leakage.
 */
@Injectable()
export class PrismaTenantService implements OnModuleInit, OnModuleDestroy {
  readonly client: PrismaClient;

  constructor(@Optional() prismaClient?: PrismaClient) {
    this.client = prismaClient ?? new PrismaClient();
  }

  async onModuleInit(): Promise<void> {
    if (process.env.DATABASE_URL) {
      await this.client.$connect();
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.client.$disconnect();
  }

  async runInTenant<T>(
    tenantId: string,
    fn: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    if (!UUID_REGEX.test(tenantId)) {
      throw new Error(`Invalid tenantId UUID: "${tenantId}"`);
    }

    return this.client.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.tenant_id', ${tenantId}, true)`;
      return fn(tx);
    });
  }
}
