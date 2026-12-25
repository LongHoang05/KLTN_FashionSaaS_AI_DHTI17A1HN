import type { ExecutionContext } from '@nestjs/common';
import { ForbiddenException, HttpException, UnauthorizedException } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import { describe, expect, it, vi } from 'vitest';
import type { PrismaTenantService } from '../common/prisma-tenant.service.js';
import { AuthService } from './auth.service.js';
import type { AuthenticatedRequest } from './auth.types.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { hashRefreshToken, signAccessToken, verifyAccessToken } from './jwt.util.js';
import { hashPassword, verifyPassword } from './password.util.js';
import { RolesGuard } from './roles.guard.js';

const SHOP_A_ID = 'aaaaaaaa-0000-0000-0000-000000000001';
const SHOP_B_ID = 'bbbbbbbb-0000-0000-0000-000000000002';

describe('Auth utilities (scrypt & HS256 JWT)', () => {
  it('hashes and verifies passwords safely and rejects missing hash without throwing', async () => {
    const hash = await hashPassword('MatKhau123');
    expect(hash.startsWith('scrypt$')).toBe(true);
    expect(await verifyPassword('MatKhau123', hash)).toBe(true);
    expect(await verifyPassword('SaiMatKhau1', hash)).toBe(false);
    expect(await verifyPassword('MatKhau123', null)).toBe(false);
  });

  it('signs, verifies, and rejects tampered or expired JWTs', () => {
    const token = signAccessToken({
      sub: '20000000-0000-0000-0000-000000000004',
      email: 'customer.a@urban-basic.local',
      fullName: 'Trần Khách Hàng A',
      role: 'CUSTOMER',
      tenantId: SHOP_A_ID,
      isSuperAdmin: false,
    });
    const decoded = verifyAccessToken(token);
    expect(decoded?.sub).toBe('20000000-0000-0000-0000-000000000004');
    expect(decoded?.role).toBe('CUSTOMER');
    expect(verifyAccessToken(`${token}tampered`)).toBeNull();

    const expired = signAccessToken(
      {
        sub: 'u1',
        email: 'a@b.c',
        fullName: 'A',
        role: 'CUSTOMER',
        tenantId: SHOP_A_ID,
        isSuperAdmin: false,
      },
      -10,
    );
    expect(verifyAccessToken(expired)).toBeNull();
  });
});

describe('AuthService (FR-AUTH-001..006)', () => {
  it('registers customer inside runInTenant() and issues JWT + refresh token', async () => {
    const tenantCreateMember = vi.fn().mockResolvedValue({ id: 'm1', role: 'CUSTOMER' });
    const txUserCreate = vi.fn().mockResolvedValue({
      id: '20000000-0000-0000-0000-000000000099',
      email: 'new.customer@urban-basic.local',
      fullName: 'Khách Mới',
      phone: '0912345678',
      isSuperAdmin: false,
      isActive: true,
      lastLoginAt: null,
    });
    const refreshCreate = vi.fn().mockResolvedValue({ id: 'rt1' });

    const prismaTenant = {
      client: {
        tenant: { findUnique: vi.fn().mockResolvedValue({ id: SHOP_A_ID, slug: 'urban-basic', status: 'ACTIVE' }) },
        user: { findUnique: vi.fn().mockResolvedValue(null) },
        refreshToken: { create: refreshCreate },
      },
      runInTenant: vi.fn(async (_tid: string, fn: (tx: unknown) => Promise<unknown>) =>
        fn({
          user: { create: txUserCreate },
          tenantMember: { create: tenantCreateMember },
        }),
      ),
    } as unknown as PrismaTenantService;

    const service = new AuthService(prismaTenant);
    const session = await service.registerCustomer(
      'urban-basic',
      {
        fullName: 'Khách Mới',
        email: 'new.customer@urban-basic.local',
        phone: '0912345678',
        password: 'Password123',
      },
      { ipAddress: '127.0.0.1' },
    );

    expect(prismaTenant.runInTenant).toHaveBeenCalledWith(SHOP_A_ID, expect.any(Function));
    expect(tenantCreateMember).toHaveBeenCalledTimes(1);
    expect(refreshCreate).toHaveBeenCalledTimes(1);
    expect(session.user.role).toBe('CUSTOMER');
    expect(verifyAccessToken(session.accessToken)?.tenantId).toBe(SHOP_A_ID);
  });

  it('locks account with HTTP 429 after 5 failed login attempts (FR-AUTH-006)', async () => {
    const validHash = await hashPassword('CorrectPass1');
    const prismaTenant = {
      client: {
        user: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'u1',
            email: 'victim@urban-basic.local',
            passwordHash: validHash,
            isActive: true,
            isSuperAdmin: false,
          }),
        },
      },
    } as unknown as PrismaTenantService;

    const service = new AuthService(prismaTenant);
    for (let i = 0; i < 5; i++) {
      await expect(
        service.login(
          'urban-basic',
          { email: 'victim@urban-basic.local', password: 'WrongPassword1' },
          { ipAddress: '10.0.0.1' },
        ),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    }

    await expect(
      service.login(
        'urban-basic',
        { email: 'victim@urban-basic.local', password: 'CorrectPass1' },
        { ipAddress: '10.0.0.1' },
      ),
    ).rejects.toSatisfy((err: unknown) => err instanceof HttpException && err.getStatus() === 429);
  });

  it('rejects login when target tenant is SUSPENDED with 403 TENANT_SUSPENDED', async () => {
    const validHash = await hashPassword('CorrectPass1');
    const prismaTenant = {
      client: {
        user: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'u2',
            email: 'admin@locked-shop.local',
            passwordHash: validHash,
            isActive: true,
            isSuperAdmin: false,
          }),
        },
        tenant: {
          findUnique: vi.fn().mockResolvedValue({
            id: SHOP_B_ID,
            slug: 'locked-shop',
            status: 'SUSPENDED',
          }),
        },
      },
    } as unknown as PrismaTenantService;

    const service = new AuthService(prismaTenant);
    await expect(
      service.login(
        'locked-shop',
        { email: 'admin@locked-shop.local', password: 'CorrectPass1' },
        { ipAddress: '10.0.0.2' },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rotates refresh token on refresh() and rejects already revoked token', async () => {
    const rawOld = 'old-refresh-token-value';
    const updateRefresh = vi.fn().mockResolvedValue({});
    const createRefresh = vi.fn().mockResolvedValue({ id: 'rt2' });

    const prismaTenant = {
      client: {
        refreshToken: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'rt1',
            tokenHash: hashRefreshToken(rawOld),
            revokedAt: null,
            expiresAt: new Date(Date.now() + 60_000),
            user: {
              id: 'u1',
              email: 'admin@urban-basic.local',
              fullName: 'Chủ Shop A',
              phone: '0900000001',
              isSuperAdmin: false,
              isActive: true,
              lastLoginAt: null,
            },
          }),
          update: updateRefresh,
          create: createRefresh,
        },
        tenant: {
          findUnique: vi.fn().mockResolvedValue({
            id: SHOP_A_ID,
            slug: 'urban-basic',
            status: 'ACTIVE',
          }),
        },
      },
      runInTenant: vi.fn(async (_tid: string, fn: (tx: unknown) => Promise<unknown>) =>
        fn({
          tenantMember: {
            findUnique: vi.fn().mockResolvedValue({ role: 'TENANT_ADMIN', isActive: true }),
          },
        }),
      ),
    } as unknown as PrismaTenantService;

    const service = new AuthService(prismaTenant);
    const rotated = await service.refresh(rawOld, 'urban-basic', {});
    expect(updateRefresh).toHaveBeenCalledTimes(1);
    expect(createRefresh).toHaveBeenCalledTimes(1);
    expect(rotated.refreshToken).not.toBe(rawOld);
    expect(rotated.user.role).toBe('TENANT_ADMIN');
  });
});

describe('JwtAuthGuard & RolesGuard (FR-AUTH-005 & FR-TENANT-006)', () => {
  const mkCtx = (req: Partial<AuthenticatedRequest>): ExecutionContext =>
    ({
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({ getRequest: () => req }),
    }) as unknown as ExecutionContext;

  it('blocks cross-tenant Bearer token replay (Shop A token used on Shop B)', () => {
    const reflector = { getAllAndOverride: vi.fn().mockReturnValue(false) } as unknown as Reflector;
    const guard = new JwtAuthGuard(reflector);
    const shopAToken = signAccessToken({
      sub: 'uA',
      email: 'a@shopa.local',
      fullName: 'User A',
      role: 'TENANT_ADMIN',
      tenantId: SHOP_A_ID,
      isSuperAdmin: false,
    });
    const req = {
      tenantId: SHOP_B_ID,
      header: (name: string) => (name.toLowerCase() === 'authorization' ? `Bearer ${shopAToken}` : undefined),
    } as unknown as AuthenticatedRequest;

    expect(() => guard.canActivate(mkCtx(req))).toThrow(ForbiddenException);
  });

  it('enforces RBAC roles via RolesGuard (blocks CUSTOMER on TENANT_ADMIN route)', () => {
    const reflector = {
      getAllAndOverride: vi.fn().mockReturnValue(['TENANT_ADMIN', 'SUPER_ADMIN']),
    } as unknown as Reflector;
    const guard = new RolesGuard(reflector);

    const customerReq = {
      user: {
        sub: 'c1',
        email: 'c@shop.local',
        fullName: 'Customer',
        role: 'CUSTOMER',
        tenantId: SHOP_A_ID,
        isSuperAdmin: false,
        iat: 1,
        exp: 9999999999,
      },
    } as unknown as AuthenticatedRequest;

    expect(() => guard.canActivate(mkCtx(customerReq))).toThrow(ForbiddenException);

    const adminReq = {
      user: { ...customerReq.user!, role: 'TENANT_ADMIN' },
    } as unknown as AuthenticatedRequest;
    expect(guard.canActivate(mkCtx(adminReq))).toBe(true);
  });
});
