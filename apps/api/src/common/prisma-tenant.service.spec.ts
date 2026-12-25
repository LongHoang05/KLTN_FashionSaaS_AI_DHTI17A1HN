import type { PrismaClient } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { PrismaTenantService } from './prisma-tenant.service.js';

describe('PrismaTenantService', () => {
  it('rejects invalid non-UUID tenantId', async () => {
    const fakeClient = {} as PrismaClient;
    const service = new PrismaTenantService(fakeClient);
    await expect(service.runInTenant('not-a-uuid', async () => 'ok')).rejects.toThrow(
      /Invalid tenantId UUID/,
    );
  });

  it('sets transaction-local app.tenant_id inside $transaction', async () => {
    const executeRaw = vi.fn().mockResolvedValue(1);
    const fakeClient = {
      $transaction: vi.fn(async (cb: (tx: unknown) => Promise<unknown>) =>
        cb({ $executeRaw: executeRaw }),
      ),
    } as unknown as PrismaClient;

    const service = new PrismaTenantService(fakeClient);
    const tenantId = 'aaaaaaaa-0000-0000-0000-000000000001';
    const result = await service.runInTenant(tenantId, async () => 'isolated-ok');

    expect(result).toBe('isolated-ok');
    expect(executeRaw).toHaveBeenCalledTimes(1);
    const [strings, param] = executeRaw.mock.calls[0] as [TemplateStringsArray, string];
    expect(strings.join('')).toContain("set_config('app.tenant_id'");
    expect(strings.join('')).toContain(', true)');
    expect(param).toBe(tenantId);
  });
});
