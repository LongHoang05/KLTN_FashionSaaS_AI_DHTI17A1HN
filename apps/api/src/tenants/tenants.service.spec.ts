import type { ExecutionContext } from '@nestjs/common';
import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { AuthService } from '../auth/auth.service.js';
import type { AuthenticatedRequest } from '../auth/auth.types.js';
import type { PrismaTenantService } from '../common/prisma-tenant.service.js';
import { TenantContextGuard } from './tenant-context.guard.js';
import { deriveOrderPrefix, extractTenantSlugFromRequest } from './tenant-presets.js';
import { TenantsService } from './tenants.service.js';

const SHOP_A_ID = 'aaaaaaaa-0000-0000-0000-000000000001';
const SHOP_B_ID = 'bbbbbbbb-0000-0000-0000-000000000002';

describe('Tenants helpers', () => {
  it('derives clean order prefixes and extracts tenant slug from header or subdomain', () => {
    expect(deriveOrderPrefix('urban-basic')).toBe('UB-');
    expect(deriveOrderPrefix('street-vibe', 2)).toBe('SV2-');
    expect(extractTenantSlugFromRequest('Urban-Basic', 'localhost')).toBe('urban-basic');
    expect(extractTenantSlugFromRequest(undefined, 'street-vibe.localhost:3000')).toBe('street-vibe');
    expect(extractTenantSlugFromRequest(undefined, 'admin.localhost')).toBeNull();
  });
});

describe('TenantsService (FR-TENANT-001..005)', () => {
  it('rejects reserved slugs like admin/api/www on registerShop', async () => {
    const prismaTenant = { client: {} } as unknown as PrismaTenantService;
    const authService = {} as unknown as AuthService;
    const service = new TenantsService(prismaTenant, authService);

    await expect(
      service.registerShop(
        {
          shopName: 'Admin Fake',
          slug: 'admin',
          fullName: 'Hacker',
          phone: '0912345678',
          email: 'h@test.local',
          password: 'Password123',
        },
        {},
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('returns 409 SLUG_CONFLICT with suggestions when slug already exists', async () => {
    const prismaTenant = {
      client: {
        tenant: { findUnique: vi.fn().mockResolvedValue({ id: SHOP_A_ID, slug: 'urban-basic' }) },
      },
    } as unknown as PrismaTenantService;
    const authService = {} as unknown as AuthService;
    const service = new TenantsService(prismaTenant, authService);

    await expect(
      service.registerShop(
        {
          shopName: 'Urban Basic Clone',
          slug: 'urban-basic',
          fullName: 'Owner',
          phone: '0912345678',
          email: 'clone@test.local',
          password: 'Password123',
        },
        {},
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('provisions tenant atomically with SET LOCAL app.tenant_id, seed categories, FREE plan & JWT', async () => {
    const executeRaw = vi.fn().mockResolvedValue(1);
    const categoryCreateMany = vi.fn().mockResolvedValue({ count: 2 });
    const auditCreate = vi.fn().mockResolvedValue({ id: 'aud1' });
    const createdTenant = {
      id: 'cccccccc-0000-0000-0000-000000000003',
      slug: 'minimal-studio',
      name: 'Minimal Studio',
      status: 'ACTIVE',
      orderPrefix: 'MS-',
      themeConfig: { color_primary: '#1B365D' },
      contactEmail: 'owner@minimal.local',
      contactPhone: '0912345678',
    };
    const createdOwner = {
      id: '20000000-0000-0000-0000-000000000050',
      email: 'owner@minimal.local',
      fullName: 'Nguyễn Chủ Shop',
      phone: '0912345678',
      isSuperAdmin: false,
      isActive: true,
      lastLoginAt: null,
    };

    const txMock = {
      tenant: {
        create: vi.fn().mockResolvedValue({ ...createdTenant, status: 'PROVISIONING' }),
        update: vi.fn().mockResolvedValue(createdTenant),
      },
      $executeRaw: executeRaw,
      user: { create: vi.fn().mockResolvedValue(createdOwner) },
      tenantMember: { create: vi.fn().mockResolvedValue({ id: 'tm1' }) },
      plan: { findUnique: vi.fn().mockResolvedValue({ id: 'plan-free', code: 'FREE' }) },
      subscription: { create: vi.fn().mockResolvedValue({ id: 'sub1' }) },
      category: { createMany: categoryCreateMany },
      auditLog: { create: auditCreate },
    };

    const prismaTenant = {
      client: {
        tenant: { findUnique: vi.fn().mockResolvedValue(null) },
        user: { findUnique: vi.fn().mockResolvedValue(null) },
        $transaction: vi.fn(async (cb: (tx: unknown) => Promise<unknown>) => cb(txMock)),
      },
    } as unknown as PrismaTenantService;

    const authService = {
      issueSessionForUser: vi.fn().mockResolvedValue({
        accessToken: 'jwt-token',
        expiresIn: 900,
        refreshToken: 'ref-token',
        user: {
          id: createdOwner.id,
          email: createdOwner.email,
          fullName: createdOwner.fullName,
          phone: createdOwner.phone,
          role: 'TENANT_ADMIN',
          tenantId: createdTenant.id,
          isSuperAdmin: false,
          lastLoginAt: null,
        },
      }),
    } as unknown as AuthService;

    const service = new TenantsService(prismaTenant, authService);
    const result = await service.registerShop(
      {
        shopName: 'Minimal Studio',
        slug: 'minimal-studio',
        fullName: 'Nguyễn Chủ Shop',
        phone: '0912345678',
        email: 'owner@minimal.local',
        password: 'Password123',
        themePreset: 'minimal_navy',
      },
      { ipAddress: '127.0.0.1' },
    );

    expect(executeRaw).toHaveBeenCalledTimes(1);
    const [sqlStrings, tidArg] = executeRaw.mock.calls[0] as [TemplateStringsArray, string];
    expect(sqlStrings.join('')).toContain("set_config('app.tenant_id'");
    expect(sqlStrings.join('')).toContain(', true)');
    expect(tidArg).toBe(createdTenant.id);
    expect(categoryCreateMany).toHaveBeenCalledTimes(1);
    expect(auditCreate).toHaveBeenCalledTimes(1);
    expect(result.tenant.status).toBe('PROVISIONING');
    expect(result.pendingApproval).toBe(true);
    expect(result.owner.email).toBe('owner@minimal.local');
  });

  it('blocks SUSPENDED tenant on getCurrentConfig with 403 TENANT_SUSPENDED', async () => {
    const prismaTenant = {
      client: {
        tenant: {
          findUnique: vi.fn().mockResolvedValue({
            id: SHOP_B_ID,
            slug: 'street-vibe',
            status: 'SUSPENDED',
          }),
        },
      },
    } as unknown as PrismaTenantService;

    const service = new TenantsService(prismaTenant, {} as AuthService);
    await expect(service.getCurrentConfig('street-vibe', undefined)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });
});

describe('TenantContextGuard (FR-TENANT-004 & FR-TENANT-006)', () => {
  it('attaches resolved tenantId and blocks cross-tenant JWT access', async () => {
    const prismaTenant = {
      client: {
        tenant: {
          findUnique: vi.fn().mockResolvedValue({
            id: SHOP_B_ID,
            slug: 'street-vibe',
            status: 'ACTIVE',
          }),
        },
      },
    } as unknown as PrismaTenantService;

    const guard = new TenantContextGuard(prismaTenant);
    const crossTenantReq = {
      header: (name: string) => (name.toLowerCase() === 'x-tenant-slug' ? 'street-vibe' : undefined),
      user: {
        sub: 'uA',
        email: 'a@urban-basic.local',
        fullName: 'User A',
        role: 'TENANT_ADMIN',
        tenantId: SHOP_A_ID,
        isSuperAdmin: false,
        iat: 1,
        exp: 9999999999,
      },
    } as unknown as AuthenticatedRequest;

    const ctx = {
      switchToHttp: () => ({ getRequest: () => crossTenantReq }),
    } as unknown as ExecutionContext;

    await expect(guard.canActivate(ctx)).rejects.toBeInstanceOf(ForbiddenException);

    // Matching tenant user succeeds
    crossTenantReq.user!.tenantId = SHOP_B_ID;
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(crossTenantReq.tenantId).toBe(SHOP_B_ID);
  });
});
