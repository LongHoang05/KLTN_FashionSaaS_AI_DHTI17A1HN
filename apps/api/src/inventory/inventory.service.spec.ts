import { BadRequestException } from '@nestjs/common';
import { InventoryTxType } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it, vi } from 'vitest';
import type { PrismaTenantService } from '../common/prisma-tenant.service.js';
import { AdjustInventoryDto } from './inventory.dto.js';
import { InventoryService } from './inventory.service.js';

describe('InventoryService', () => {
  const tenantId = 'aaaaaaaa-0000-0000-0000-000000000001';
  const variantId = '60000000-0000-0000-0000-000000000001';

  it('restocks variant and appends immutable inventory transaction inside runInTenant', async () => {
    const txCreate = vi.fn().mockResolvedValue({
      id: 'tx-1',
      variantId,
      txType: InventoryTxType.RESTOCK,
      deltaQty: 10,
      balanceAfter: 22,
    });

    const runInTenant = vi.fn(async (_tid: string, fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        productVariant: {
          findUnique: vi.fn().mockResolvedValue({
            id: variantId,
            sku: 'UB-SM-TRANG-M',
            onHandQty: 12,
            reservedQty: 2,
          }),
          update: vi.fn().mockResolvedValue({
            id: variantId,
            sku: 'UB-SM-TRANG-M',
            onHandQty: 22,
            reservedQty: 2,
          }),
        },
        inventoryTransaction: { create: txCreate },
      }),
    );

    const service = new InventoryService({ runInTenant } as unknown as PrismaTenantService);
    const result = await service.adjustStock(tenantId, {
      variantId,
      txType: InventoryTxType.RESTOCK,
      deltaQty: 10,
      note: 'Nhập lô mới',
    });

    expect(runInTenant).toHaveBeenCalledWith(tenantId, expect.any(Function));
    expect(result.variant.onHandQty).toBe(22);
    expect(result.variant.availableQty).toBe(20);
    expect(txCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenantId,
          variantId,
          txType: InventoryTxType.RESTOCK,
          deltaQty: 10,
          balanceAfter: 22,
        }),
      }),
    );
  });

  it('blocks adjustment that reduces onHandQty below reservedQty', async () => {
    const runInTenant = vi.fn(async (_tid: string, fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        productVariant: {
          findUnique: vi.fn().mockResolvedValue({
            id: variantId,
            sku: 'UB-SM-TRANG-M',
            onHandQty: 5,
            reservedQty: 4,
          }),
        },
      }),
    );

    const service = new InventoryService({ runInTenant } as unknown as PrismaTenantService);
    await expect(
      service.adjustStock(tenantId, {
        variantId,
        txType: InventoryTxType.MANUAL_ADJUST,
        deltaQty: -3,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('accepts seeded PostgreSQL UUIDs and rejects malformed variantId in AdjustInventoryDto', async () => {
    const validDto = plainToInstance(AdjustInventoryDto, {
      variantId: '60000000-0000-0000-0000-000000000004',
      txType: InventoryTxType.RESTOCK,
      deltaQty: 5,
      note: 'Nhập bổ sung hàng mới',
    });
    expect(await validate(validDto)).toHaveLength(0);

    const invalidDto = plainToInstance(AdjustInventoryDto, {
      variantId: 'not-a-uuid',
      txType: InventoryTxType.RESTOCK,
      deltaQty: 5,
    });
    const errors = await validate(invalidDto);
    expect(errors.some((e) => e.property === 'variantId')).toBe(true);
  });
});
