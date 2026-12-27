import { BadRequestException, NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { JwtUserPayload } from '../auth/auth.types.js';
import type { PrismaTenantService } from '../common/prisma-tenant.service.js';
import { PlatformService } from './platform.service.js';

const SUPER_ADMIN_ACTOR: JwtUserPayload = {
  sub: '00000000-0000-0000-0000-000000000099',
  email: 'superadmin@platform.local',
  fullName: 'Quản trị nền tảng',
  role: 'SUPER_ADMIN',
  tenantId: null,
  isSuperAdmin: true,
  iat: 1700000000,
  exp: 1700000900,
};

function makeMockPrisma() {
  const tx = {
    $executeRaw: vi.fn(),
    tenant: { findMany: vi.fn(), update: vi.fn() },
    vtonJob: { findMany: vi.fn() },
    aiUsageLog: { findMany: vi.fn(), count: vi.fn(), aggregate: vi.fn() },
    auditLog: { findMany: vi.fn(), create: vi.fn() },
    plan: { findUnique: vi.fn(), create: vi.fn() },
    subscription: { findFirst: vi.fn(), update: vi.fn(), create: vi.fn() },
  };
  const client = {
    $transaction: vi.fn(async (fn: (t: typeof tx) => Promise<unknown>) => fn(tx)),
    tenant: { findMany: tx.tenant.findMany, findUnique: vi.fn() },
    vtonJob: tx.vtonJob,
    aiUsageLog: tx.aiUsageLog,
    auditLog: tx.auditLog,
  };
  const prismaTenant = {
    client,
    runInTenant: vi.fn(async (_tenantId: string, fn: (t: typeof tx) => Promise<unknown>) => fn(tx)),
  } as unknown as PrismaTenantService;

  return { prismaTenant, client, tx };
}

describe('PlatformService (Super Admin UC-07, UC-08, UC-35)', () => {
  it('computes overview metrics (tenants, VTON queue, peak VRAM, AI error rate) without reading private orders', async () => {
    const { prismaTenant, client } = makeMockPrisma();
    client.tenant.findMany.mockResolvedValue([
      {
        id: 'aaaaaaaa-0000-0000-0000-000000000001',
        slug: 'urban-basic',
        name: 'Urban Basic',
        status: 'ACTIVE',
        orderPrefix: 'UB',
        contactEmail: 'admin@urban-basic.local',
        suspendedReason: null,
        createdAt: new Date('2026-12-01T00:00:00Z'),
        subscriptions: [
          {
            vtonUsed: 170,
            gpuSecondsUsed: 4200,
            llmTokensUsed: 500000,
            plan: {
              code: 'PRO',
              name: 'Gói Chuyên nghiệp (PRO)',
              maxVtonMonthly: 200,
              maxGpuSeconds: 12000,
              maxLlmTokens: 2000000,
            },
          },
        ],
      },
      {
        id: 'bbbbbbbb-0000-0000-0000-000000000002',
        slug: 'street-vibe',
        name: 'Street Vibe',
        status: 'SUSPENDED',
        orderPrefix: 'SV',
        contactEmail: 'admin@street-vibe.local',
        suspendedReason: 'Kiểm tra chính sách',
        createdAt: new Date('2026-12-02T00:00:00Z'),
        subscriptions: [
          {
            vtonUsed: 20,
            gpuSecondsUsed: 1200,
            llmTokensUsed: 20000,
            plan: {
              code: 'FREE',
              name: 'Gói Miễn phí',
              maxVtonMonthly: 20,
              maxGpuSeconds: 1200,
              maxLlmTokens: 100000,
            },
          },
        ],
      },
    ]);
    client.vtonJob.findMany
      .mockResolvedValueOnce([
        { status: 'COMPLETED', isCacheHit: true },
        { status: 'COMPLETED', isCacheHit: false },
        { status: 'FAILED', isCacheHit: false },
      ])
      .mockResolvedValueOnce([
        { status: 'QUEUED' },
        { status: 'PROCESSING' },
      ]);
    client.aiUsageLog.findMany.mockResolvedValue([
      { tokensGenerated: 320, gpuSeconds: 12.5, vramPeakMb: 6420, status: 'SUCCESS' },
      { tokensGenerated: 0, gpuSeconds: 0, vramPeakMb: 7100, status: 'FAILED' },
    ]);
    client.auditLog.findMany.mockResolvedValue([]);

    const service = new PlatformService(prismaTenant);
    const overview = await service.getOverview();

    expect(overview.tenants.total).toBe(2);
    expect(overview.tenants.active).toBe(1);
    expect(overview.tenants.suspended).toBe(1);
    expect(overview.tenants.proCount).toBe(1);
    expect(overview.vtonQueue.queued).toBe(1);
    expect(overview.vtonQueue.processing).toBe(1);
    expect(overview.vtonQueue.completed24h).toBe(2);
    expect(overview.vtonQueue.failed24h).toBe(1);
    expect(overview.vtonQueue.cacheHitRatePct).toBe(33);
    expect(overview.aiResources24h.peakVramMb).toBe(7100);
    expect(overview.aiResources24h.errorRatePct).toBe(50);
    expect(overview.topTenantsByUsage[0]?.usage.alertLevel).toBe('EXHAUSTED_100');
    expect(overview.topTenantsByUsage[1]?.usage.alertLevel).toBe('WARNING_80');
  });

  it('requires a reason (>= 5 chars) when updating tenant status and logs audit_logs inside runInTenant', async () => {
    const { prismaTenant, client, tx } = makeMockPrisma();
    const service = new PlatformService(prismaTenant);

    await expect(
      service.updateTenantStatus(
        'aaaaaaaa-0000-0000-0000-000000000001',
        { status: 'SUSPENDED', reason: '   ' },
        SUPER_ADMIN_ACTOR,
      ),
    ).rejects.toThrow(BadRequestException);

    client.tenant.findUnique.mockResolvedValue({
      id: 'aaaaaaaa-0000-0000-0000-000000000001',
      slug: 'urban-basic',
      status: 'ACTIVE',
      suspendedReason: null,
    });
    tx.tenant.update.mockResolvedValue({
      id: 'aaaaaaaa-0000-0000-0000-000000000001',
      slug: 'urban-basic',
      status: 'SUSPENDED',
      suspendedReason: 'Tạm khóa do phát hiện gian lận',
    });

    const updated = await service.updateTenantStatus(
      'aaaaaaaa-0000-0000-0000-000000000001',
      { status: 'SUSPENDED', reason: 'Tạm khóa do phát hiện gian lận' },
      SUPER_ADMIN_ACTOR,
    );

    expect(updated.status).toBe('SUSPENDED');
    expect(prismaTenant.runInTenant).toHaveBeenCalledWith(
      'aaaaaaaa-0000-0000-0000-000000000001',
      expect.any(Function),
    );
    expect(tx.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: 'TENANT_SUSPENDED',
          actorRole: 'SUPER_ADMIN',
          reason: 'Tạm khóa do phát hiện gian lận',
        }),
      }),
    );
  });

  it('throws 404 when updating plan of non-existent tenant', async () => {
    const { prismaTenant, client } = makeMockPrisma();
    client.tenant.findUnique.mockResolvedValue(null);
    const service = new PlatformService(prismaTenant);

    await expect(
      service.updateTenantPlan(
        'aaaaaaaa-0000-0000-0000-000000000099',
        { planCode: 'PRO', reason: 'Nâng cấp gói PRO' },
        SUPER_ADMIN_ACTOR,
      ),
    ).rejects.toThrow(NotFoundException);
  });
});
