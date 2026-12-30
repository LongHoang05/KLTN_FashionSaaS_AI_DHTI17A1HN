import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { ConsentAction, ConsentType } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import type { PrismaTenantService } from '../common/prisma-tenant.service.js';
import { StoreService } from './store.service.js';

describe('StoreService', () => {
  const tenantId = 'aaaaaaaa-0000-0000-0000-000000000001';

  it('returns public store config without exposing sensitive fields', async () => {
    const findUnique = vi.fn().mockResolvedValue({
      id: tenantId,
      slug: 'urban-basic',
      name: 'Urban Basic',
      status: 'ACTIVE',
      themeConfig: { color_primary: '#1B365D', color_accent: '#0F766E' },
      contactPhone: '0900000001',
      contactEmail: 'admin@urban-basic.local',
    });

    const prismaTenant = {
      client: { tenant: { findUnique } },
      runInTenant: vi.fn(),
    } as unknown as PrismaTenantService;

    const service = new StoreService(prismaTenant);
    const config = await service.getPublicStoreConfig('urban-basic');

    expect(config.tenantId).toBe(tenantId);
    expect(config.name).toBe('Urban Basic');
    expect(config.themeConfig).toEqual({ color_primary: '#1B365D', color_accent: '#0F766E' });
    expect('webhookSecretEnc' in config).toBe(false);
  });

  it('throws 403 TENANT_SUSPENDED for suspended tenants', async () => {
    const findUnique = vi.fn().mockResolvedValue({
      id: tenantId,
      slug: 'urban-basic',
      name: 'Urban Basic',
      status: 'SUSPENDED',
      themeConfig: {},
      contactPhone: null,
      contactEmail: null,
    });

    const prismaTenant = {
      client: { tenant: { findUnique } },
      runInTenant: vi.fn(),
    } as unknown as PrismaTenantService;

    const service = new StoreService(prismaTenant);
    await expect(service.getPublicStoreConfig('urban-basic')).rejects.toThrow(ForbiddenException);
  });

  it('throws 404 NOT_FOUND for unknown slug', async () => {
    const prismaTenant = {
      client: { tenant: { findUnique: vi.fn().mockResolvedValue(null) } },
      runInTenant: vi.fn(),
    } as unknown as PrismaTenantService;

    const service = new StoreService(prismaTenant);
    await expect(service.getPublicStoreConfig('unknown-shop')).rejects.toThrow(NotFoundException);
  });

  it('records consent log inside runInTenant with hashed IP', async () => {
    const now = new Date('2026-12-26T09:00:00.000Z');
    const consentCreate = vi.fn().mockResolvedValue({
      id: 'c0000000-0000-0000-0000-000000000001',
      tenantId,
      sessionId: 'sess_demo_urban_01',
      consentType: ConsentType.BEHAVIOR_SESSION,
      policyVersion: 'v1.0',
      action: ConsentAction.GRANTED,
      createdAt: now,
    });

    const runInTenant = vi.fn(async (_tid: string, fn: (tx: unknown) => Promise<unknown>) =>
      fn({ consentLog: { create: consentCreate } }),
    );

    const prismaTenant = {
      client: {
        tenant: {
          findUnique: vi.fn().mockResolvedValue({
            id: tenantId,
            slug: 'urban-basic',
            name: 'Urban Basic',
            status: 'ACTIVE',
            themeConfig: {},
            contactPhone: null,
            contactEmail: null,
          }),
        },
      },
      runInTenant,
    } as unknown as PrismaTenantService;

    const service = new StoreService(prismaTenant);
    const result = await service.recordConsent(
      'urban-basic',
      {
        sessionId: 'sess_demo_urban_01',
        consentType: ConsentType.BEHAVIOR_SESSION,
        policyVersion: 'v1.0',
        action: ConsentAction.GRANTED,
      },
      { ip: '127.0.0.1' },
    );

    expect(runInTenant).toHaveBeenCalledWith(tenantId, expect.any(Function));
    expect(consentCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenantId,
          sessionId: 'sess_demo_urban_01',
          consentType: ConsentType.BEHAVIOR_SESSION,
          action: ConsentAction.GRANTED,
          ipHash: expect.stringMatching(/^[a-f0-9]{64}$/),
        }),
      }),
    );
    expect(result.createdAt).toBe(now.toISOString());
  });
});
