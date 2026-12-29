import { BadRequestException, ConflictException } from '@nestjs/common';
import { DiscountType } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import type { PrismaTenantService } from '../common/prisma-tenant.service.js';
import { CouponsService } from './coupons.service.js';

describe('CouponsService', () => {
  const tenantId = 'aaaaaaaa-0000-0000-0000-000000000001';

  it('calculates percentage discount capped by maxDiscountVnd inside runInTenant', async () => {
    const runInTenant = vi.fn(async (_tid: string, fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        coupon: {
          findUnique: vi.fn().mockResolvedValue({
            id: '70000000-0000-0000-0000-000000000001',
            tenantId,
            code: 'LINEN10',
            discountType: DiscountType.PERCENT,
            discountValue: 10,
            maxDiscountVnd: 50000,
            minOrderVnd: 399000,
            maxUses: 100,
            usedCount: 5,
            startsAt: new Date('2026-01-01T00:00:00Z'),
            endsAt: null,
            isPublicForAi: true,
            isActive: true,
          }),
        },
      }),
    );

    const service = new CouponsService({ runInTenant } as unknown as PrismaTenantService);
    const res = await service.validateCouponForTenant(
      tenantId,
      { code: 'linen10', subtotalVnd: 800000 },
      new Date('2026-12-29T00:00:00Z'),
    );

    expect(runInTenant).toHaveBeenCalledWith(tenantId, expect.any(Function));
    expect(res.discountVnd).toBe(50000);
    expect(res.finalTotalVnd).toBe(750000);
    expect(res.isPublicForAi).toBe(true);
  });

  it('rejects coupon when subtotal is below minOrderVnd', async () => {
    const runInTenant = vi.fn(async (_tid: string, fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        coupon: {
          findUnique: vi.fn().mockResolvedValue({
            id: '70000000-0000-0000-0000-000000000001',
            tenantId,
            code: 'LINEN10',
            discountType: DiscountType.PERCENT,
            discountValue: 10,
            maxDiscountVnd: 50000,
            minOrderVnd: 399000,
            maxUses: 100,
            usedCount: 5,
            startsAt: new Date('2026-01-01T00:00:00Z'),
            endsAt: null,
            isPublicForAi: true,
            isActive: true,
          }),
        },
      }),
    );

    const service = new CouponsService({ runInTenant } as unknown as PrismaTenantService);
    await expect(
      service.validateCouponForTenant(tenantId, { code: 'LINEN10', subtotalVnd: 350000 }),
    ).rejects.toThrow(BadRequestException);
  });

  it('throws 409 COUPON_EXHAUSTED when usedCount >= maxUses', async () => {
    const runInTenant = vi.fn(async (_tid: string, fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        coupon: {
          findUnique: vi.fn().mockResolvedValue({
            id: '70000000-0000-0000-0000-000000000002',
            tenantId,
            code: 'VIPNOIBO',
            discountType: DiscountType.FIXED_AMOUNT,
            discountValue: 100000,
            maxDiscountVnd: null,
            minOrderVnd: 700000,
            maxUses: 20,
            usedCount: 20,
            startsAt: new Date('2026-01-01T00:00:00Z'),
            endsAt: null,
            isPublicForAi: false,
            isActive: true,
          }),
        },
      }),
    );

    const service = new CouponsService({ runInTenant } as unknown as PrismaTenantService);
    await expect(
      service.validateCouponForTenant(tenantId, { code: 'VIPNOIBO', subtotalVnd: 900000 }),
    ).rejects.toThrow(ConflictException);
  });
});
