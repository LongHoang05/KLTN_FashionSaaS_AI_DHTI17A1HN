import { ConflictException } from '@nestjs/common';
import { ExchangeStatus, OrderStatus } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import type { PrismaTenantService } from '../common/prisma-tenant.service.js';
import { OrdersService } from './orders.service.js';

describe('OrdersService', () => {
  const tenantId = 'aaaaaaaa-0000-0000-0000-000000000001';
  const orderId = '80000000-0000-0000-0000-000000000001';

  it('rejects invalid SM-03 order transition (PENDING -> SHIPPING)', async () => {
    const runInTenant = vi.fn(async (_tid: string, fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        order: {
          findUnique: vi.fn().mockResolvedValue({
            id: orderId,
            status: OrderStatus.PENDING,
            items: [],
          }),
        },
      }),
    );

    const service = new OrdersService({ runInTenant } as unknown as PrismaTenantService);
    await expect(
      service.updateOrderStatus(tenantId, orderId, { status: OrderStatus.SHIPPING }),
    ).rejects.toThrow(ConflictException);
  });

  it('transitions PAID -> PACKING and logs order_status_histories inside runInTenant', async () => {
    const historyCreate = vi.fn().mockResolvedValue({ id: 'hist-1' });
    const runInTenant = vi.fn(async (_tid: string, fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        order: {
          findUnique: vi.fn().mockResolvedValue({
            id: orderId,
            orderCode: 'UB-202612-001',
            status: OrderStatus.PAID,
            items: [],
          }),
          update: vi.fn().mockResolvedValue({
            id: orderId,
            status: OrderStatus.PACKING,
          }),
        },
        orderStatusHistory: { create: historyCreate },
      }),
    );

    const service = new OrdersService({ runInTenant } as unknown as PrismaTenantService);
    const updated = await service.updateOrderStatus(tenantId, orderId, {
      status: OrderStatus.PACKING,
    });

    expect(runInTenant).toHaveBeenCalledWith(tenantId, expect.any(Function));
    expect(updated.status).toBe(OrderStatus.PACKING);
    expect(historyCreate).toHaveBeenCalledTimes(1);
  });

  it('rejects size exchange approval when order completed more than 7 days ago', async () => {
    const runInTenant = vi.fn(async (_tid: string, fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        exchangeRequest: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'ex-1',
            order: { completedAt: new Date('2026-12-01T00:00:00Z') },
          }),
        },
      }),
    );

    const service = new OrdersService({ runInTenant } as unknown as PrismaTenantService);
    await expect(
      service.reviewExchangeRequest(
        tenantId,
        'ex-1',
        { status: ExchangeStatus.APPROVED },
        undefined,
        new Date('2026-12-15T00:00:00Z'),
      ),
    ).rejects.toThrow(ConflictException);
  });
});
