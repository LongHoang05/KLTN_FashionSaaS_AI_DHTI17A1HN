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
    tenant: { findMany: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
    vtonJob: { findMany: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
    aiUsageLog: { findMany: vi.fn(), count: vi.fn(), aggregate: vi.fn() },
    auditLog: { findMany: vi.fn(), create: vi.fn() },
    plan: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn() },
    subscription: { findFirst: vi.fn(), findMany: vi.fn(), update: vi.fn(), create: vi.fn() },
    tenantMember: { findFirst: vi.fn(), count: vi.fn() },
    user: { update: vi.fn() },
    refreshToken: { updateMany: vi.fn() },
    product: { count: vi.fn() },
  };
  const client = {
    $transaction: vi.fn(async (fn: (t: typeof tx) => Promise<unknown>) => fn(tx)),
    tenant: { findMany: tx.tenant.findMany, findUnique: vi.fn() },
    plan: { findMany: vi.fn(), findUnique: vi.fn() },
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
            status: 'SUB_ACTIVE',
            vtonUsed: 170,
            gpuSecondsUsed: 4200,
            llmTokensUsed: 500000,
            periodStart: new Date(Date.now() - 25 * 24 * 60 * 60 * 1000),
            periodEnd: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
            plan: {
              code: 'PRO',
              name: 'Gói Chuyên nghiệp (PRO)',
              priceVndMonth: 299000,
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
    expect(overview.billing.mrrVnd).toBe(299000);
    expect(overview.billing.arrVnd).toBe(299000 * 12);
    expect(overview.billing.paidActiveTenants).toBe(1);
    expect(overview.billing.expiringSoonCount).toBe(1);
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

  it('cancels a stuck QUEUED VTON job, refunds 1 vtonUsed quota and writes audit_logs', async () => {
    const { prismaTenant, tx } = makeMockPrisma();
    tx.vtonJob.findUnique.mockResolvedValue({
      id: '99999999-0000-0000-0000-000000000001',
      tenantId: 'aaaaaaaa-0000-0000-0000-000000000001',
      status: 'QUEUED',
      quotaReserved: true,
      quotaRefunded: false,
    });
    tx.vtonJob.update.mockResolvedValue({
      id: '99999999-0000-0000-0000-000000000001',
      status: 'CANCELLED',
      quotaRefunded: true,
    });
    tx.subscription.findFirst.mockResolvedValue({
      id: 'sub-1',
      vtonUsed: 15,
    });

    const service = new PlatformService(prismaTenant);
    const result = await service.cancelVtonJob(
      '99999999-0000-0000-0000-000000000001',
      { reason: 'Job treo quá 90s trên worker GPU' },
      SUPER_ADMIN_ACTOR,
    );

    expect(result.status).toBe('CANCELLED');
    expect(result.quotaRefunded).toBe(true);
    expect(tx.subscription.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'sub-1' }, data: { vtonUsed: 14 } }),
    );
    expect(tx.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: 'VTON_JOB_CANCELLED_BY_ADMIN' }),
      }),
    );
  });

  it('resets tenant owner password, revokes active refresh tokens and logs audit_logs', async () => {
    const { prismaTenant, client, tx } = makeMockPrisma();
    client.tenant.findUnique.mockResolvedValue({
      id: 'aaaaaaaa-0000-0000-0000-000000000001',
      slug: 'urban-basic',
    });
    tx.tenantMember.findFirst.mockResolvedValue({
      userId: '20000000-0000-0000-0000-000000000002',
      user: {
        id: '20000000-0000-0000-0000-000000000002',
        email: 'admin@urban-basic.local',
        fullName: 'Nguyễn Chủ Shop A',
      },
    });

    const service = new PlatformService(prismaTenant);
    const res = await service.resetTenantOwnerPassword(
      'aaaaaaaa-0000-0000-0000-000000000001',
      { newPassword: 'TempPassword2026', reason: 'Chủ shop quên mật khẩu liên hệ hotline' },
      SUPER_ADMIN_ACTOR,
    );

    expect(res.ownerEmail).toBe('admin@urban-basic.local');
    expect(tx.user.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: '20000000-0000-0000-0000-000000000002' },
        data: { passwordHash: expect.stringMatching(/^scrypt\$/) },
      }),
    );
    expect(tx.refreshToken.updateMany).toHaveBeenCalledTimes(1);
    expect(tx.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: 'TENANT_OWNER_PASSWORD_RESET' }),
      }),
    );
  });

  it('renews tenant subscription by N months, resets usage when requested and logs SUBSCRIPTION_RENEWED', async () => {
    const { prismaTenant, client, tx } = makeMockPrisma();
    const currentEnd = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);
    const expectedEnd = new Date(currentEnd.getTime() + 3 * 30 * 24 * 60 * 60 * 1000);
    client.tenant.findUnique.mockResolvedValue({
      id: 'aaaaaaaa-0000-0000-0000-000000000001',
      slug: 'urban-basic',
    });
    tx.subscription.findFirst.mockResolvedValue({
      id: 'sub-pro-1',
      status: 'SUB_ACTIVE',
      periodEnd: currentEnd,
      plan: { code: 'PRO', priceVndMonth: 299000 },
    });
    tx.subscription.update.mockResolvedValue({
      id: 'sub-pro-1',
      status: 'SUB_ACTIVE',
      periodEnd: expectedEnd,
    });

    const service = new PlatformService(prismaTenant);
    const res = await service.renewTenantSubscription(
      'aaaaaaaa-0000-0000-0000-000000000001',
      { months: 3, resetUsage: true, reason: 'Đã nhận chuyển khoản gia hạn 3 tháng gói PRO' },
      SUPER_ADMIN_ACTOR,
    );

    expect(res.months).toBe(3);
    expect(res.amountVnd).toBe(897000);
    expect(tx.subscription.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'sub-pro-1' },
        data: expect.objectContaining({
          status: 'SUB_ACTIVE',
          vtonUsed: 0,
          gpuSecondsUsed: 0,
          llmTokensUsed: 0,
        }),
      }),
    );
    expect(tx.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: 'SUBSCRIPTION_RENEWED' }),
      }),
    );
  });

  it('updates tenant theme_config JSONB via support action inside runInTenant and logs audit_logs', async () => {
    const { prismaTenant, client, tx } = makeMockPrisma();
    client.tenant.findUnique.mockResolvedValue({
      id: 'aaaaaaaa-0000-0000-0000-000000000001',
      slug: 'urban-basic',
      themeConfig: { color_primary: '#18181B', color_accent: '#0F766E', color_surface: '#FFFFFF' },
    });

    const service = new PlatformService(prismaTenant);
    const res = await service.updateTenantTheme(
      'aaaaaaaa-0000-0000-0000-000000000001',
      {
        colorPrimary: '#1b365d',
        colorAccent: '#0f766e',
        colorSurface: '#ffffff',
        fontFamily: 'Be Vietnam Pro',
        heroHeadline: 'Bộ sưu tập Linen mới',
        reason: 'Hỗ trợ chủ shop đổi màu nhận diện theo yêu cầu qua hotline',
      },
      SUPER_ADMIN_ACTOR,
    );

    expect(res.themeConfig.colorPrimary).toBe('#1B365D');
    expect(prismaTenant.runInTenant).toHaveBeenCalledWith(
      'aaaaaaaa-0000-0000-0000-000000000001',
      expect.any(Function),
    );
    expect(tx.tenant.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'aaaaaaaa-0000-0000-0000-000000000001' },
        data: {
          themeConfig: expect.objectContaining({
            color_primary: '#1B365D',
            color_accent: '#0F766E',
            color_surface: '#FFFFFF',
            hero_headline: 'Bộ sưu tập Linen mới',
          }),
        },
      }),
    );
    expect(tx.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: 'TENANT_THEME_UPDATED_BY_SUPPORT' }),
      }),
    );

    await expect(
      service.updateTenantTheme(
        'aaaaaaaa-0000-0000-0000-000000000001',
        {
          colorPrimary: '#18181B',
          colorAccent: '#0F766E',
          colorSurface: '#FFFFFF',
          customCss: '</style><script>alert(1)</script>',
          reason: 'Thử tải CSS chứa mã độc để kiểm tra bộ lọc bảo mật',
        },
        SUPER_ADMIN_ACTOR,
      ),
    ).rejects.toThrow(BadRequestException);
  });
});
