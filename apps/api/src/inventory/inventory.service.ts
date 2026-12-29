import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InventoryTxType, StockResStatus } from '@prisma/client';
import { PrismaTenantService } from '../common/prisma-tenant.service.js';
import type { AdjustInventoryDto } from './inventory.dto.js';

@Injectable()
export class InventoryService {
  constructor(private readonly prismaTenant: PrismaTenantService) {}

  async listMerchantInventory(tenantId: string) {
    return this.prismaTenant.runInTenant(tenantId, async (tx) => {
      const variants = await tx.productVariant.findMany({
        orderBy: [{ onHandQty: 'asc' }, { sku: 'asc' }],
        include: {
          product: {
            select: {
              id: true,
              slug: true,
              name: true,
              status: true,
              category: { select: { name: true, slug: true } },
            },
          },
        },
      });

      return variants.map((variant) => {
        const availableQty = Math.max(0, variant.onHandQty - variant.reservedQty);
        return {
          id: variant.id,
          sku: variant.sku,
          colorName: variant.colorName,
          colorHex: variant.colorHex,
          size: variant.size,
          priceVnd: variant.priceVnd,
          onHandQty: variant.onHandQty,
          reservedQty: variant.reservedQty,
          availableQty,
          lowStockThreshold: variant.lowStockThreshold,
          isLowStock: availableQty <= variant.lowStockThreshold,
          isActive: variant.isActive,
          product: variant.product,
        };
      });
    });
  }

  async listInventoryTransactions(tenantId: string, limit = 50) {
    return this.prismaTenant.runInTenant(tenantId, async (tx) => {
      return tx.inventoryTransaction.findMany({
        orderBy: { createdAt: 'desc' },
        take: Math.min(100, Math.max(1, limit)),
        include: {
          variant: {
            select: {
              sku: true,
              colorName: true,
              size: true,
              product: { select: { name: true } },
            },
          },
        },
      });
    });
  }

  async adjustStock(tenantId: string, dto: AdjustInventoryDto, actorId?: string) {
    if (dto.deltaQty === 0) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Số lượng điều chỉnh kho (deltaQty) phải khác 0.',
      });
    }

    if (
      dto.txType !== InventoryTxType.RESTOCK &&
      dto.txType !== InventoryTxType.MANUAL_ADJUST &&
      dto.txType !== InventoryTxType.INITIAL
    ) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Chỉ chấp nhận loại giao dịch INITIAL, RESTOCK hoặc MANUAL_ADJUST cho kiểm kê kho.',
      });
    }

    return this.prismaTenant.runInTenant(tenantId, async (tx) => {
      const variant = await tx.productVariant.findUnique({
        where: { id: dto.variantId },
      });

      if (!variant) {
        throw new NotFoundException({
          code: 'NOT_FOUND',
          message: 'Không tìm thấy biến thể SKU trong kho của cửa hàng này.',
        });
      }

      const nextOnHand = variant.onHandQty + dto.deltaQty;
      if (nextOnHand < variant.reservedQty) {
        throw new BadRequestException({
          code: 'OUT_OF_STOCK',
          message: `Không thể giảm tồn kho xuống ${nextOnHand} nhỏ hơn lượng đang giữ chỗ (${variant.reservedQty}).`,
        });
      }

      const updatedVariant = await tx.productVariant.update({
        where: { id: variant.id },
        data: { onHandQty: nextOnHand },
      });

      const ledgerEntry = await tx.inventoryTransaction.create({
        data: {
          tenantId,
          variantId: variant.id,
          txType: dto.txType,
          deltaQty: dto.deltaQty,
          balanceAfter: updatedVariant.onHandQty,
          note: dto.note ?? 'Điều chỉnh kiểm kê kho từ Merchant Dashboard',
          createdBy: actorId ?? null,
        },
      });

      return {
        variant: {
          id: updatedVariant.id,
          sku: updatedVariant.sku,
          onHandQty: updatedVariant.onHandQty,
          reservedQty: updatedVariant.reservedQty,
          availableQty: Math.max(0, updatedVariant.onHandQty - updatedVariant.reservedQty),
        },
        transaction: ledgerEntry,
      };
    });
  }

  async releaseExpiredReservations(tenantId: string, now = new Date()): Promise<{ releasedCount: number }> {
    return this.prismaTenant.runInTenant(tenantId, async (tx) => {
      const expired = await tx.stockReservation.findMany({
        where: {
          status: StockResStatus.RESERVED,
          expiresAt: { lt: now },
        },
      });

      for (const res of expired) {
        await tx.stockReservation.update({
          where: { id: res.id },
          data: { status: StockResStatus.RELEASED, releasedAt: now },
        });
        await tx.productVariant.update({
          where: { id: res.variantId },
          data: { reservedQty: { decrement: res.qty } },
        });
      }

      return { releasedCount: expired.length };
    });
  }
}
