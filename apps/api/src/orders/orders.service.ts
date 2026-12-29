import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ExchangeStatus,
  InventoryTxType,
  OrderStatus,
  PaymentStatus,
  StockResStatus,
  UserEventType,
} from '@prisma/client';
import { PrismaTenantService } from '../common/prisma-tenant.service.js';
import type {
  CancelOrderDto,
  ReconcileOrderDto,
  ReviewExchangeRequestDto,
  UpdateOrderStatusDto,
} from './orders.dto.js';

const ALLOWED_ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  [OrderStatus.PENDING]: [OrderStatus.PAID, OrderStatus.CANCELLED],
  [OrderStatus.PAID]: [OrderStatus.PACKING, OrderStatus.CANCELLED],
  [OrderStatus.PACKING]: [OrderStatus.SHIPPING, OrderStatus.CANCELLED],
  [OrderStatus.SHIPPING]: [OrderStatus.COMPLETED],
  [OrderStatus.COMPLETED]: [OrderStatus.EXCHANGE_REQUESTED, OrderStatus.REFUNDED],
  [OrderStatus.EXCHANGE_REQUESTED]: [OrderStatus.COMPLETED, OrderStatus.REFUNDED],
  [OrderStatus.CANCELLED]: [],
  [OrderStatus.REFUNDED]: [],
};

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

@Injectable()
export class OrdersService {
  constructor(private readonly prismaTenant: PrismaTenantService) {}

  async listMerchantOrders(tenantId: string, statusFilter?: OrderStatus) {
    return this.prismaTenant.runInTenant(tenantId, async (tx) => {
      return tx.order.findMany({
        where: statusFilter ? { status: statusFilter } : undefined,
        orderBy: { createdAt: 'desc' },
        include: {
          items: true,
          paymentTxs: { orderBy: { webhookReceivedAt: 'desc' } },
          exchangeRequests: {
            orderBy: { createdAt: 'desc' },
            include: {
              requestedVariant: { select: { sku: true, colorName: true, size: true } },
            },
          },
          histories: { orderBy: { createdAt: 'desc' }, take: 5 },
        },
        take: 50,
      });
    });
  }

  async updateOrderStatus(
    tenantId: string,
    orderId: string,
    dto: UpdateOrderStatusDto,
    actorId?: string,
  ) {
    return this.prismaTenant.runInTenant(tenantId, async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: { items: true },
      });

      if (!order) {
        throw new NotFoundException({
          code: 'NOT_FOUND',
          message: 'Không tìm thấy đơn hàng trong cửa hàng này.',
        });
      }

      const allowedNext = ALLOWED_ORDER_TRANSITIONS[order.status] ?? [];
      if (!allowedNext.includes(dto.status)) {
        throw new ConflictException({
          code: 'INVALID_ORDER_TRANSITION',
          message: `Không thể chuyển trạng thái đơn từ ${order.status} sang ${dto.status} (SM-03).`,
        });
      }

      const now = new Date();
      const updated = await tx.order.update({
        where: { id: orderId },
        data: {
          status: dto.status,
          ...(dto.trackingCode !== undefined ? { trackingCode: dto.trackingCode } : {}),
          ...(dto.status === OrderStatus.PAID ? { paidAt: now } : {}),
          ...(dto.status === OrderStatus.COMPLETED ? { completedAt: now } : {}),
        },
      });

      await tx.orderStatusHistory.create({
        data: {
          tenantId,
          orderId,
          fromStatus: order.status,
          toStatus: dto.status,
          actorId: actorId ?? null,
          actorRole: 'TENANT_ADMIN',
          reason: dto.reason ?? `Cập nhật trạng thái sang ${dto.status}`,
        },
      });

      // BR-BEH-01: Server-only PURCHASE event recorded when payment transitions to PAID.
      if (dto.status === OrderStatus.PAID && order.items.length > 0) {
        for (const item of order.items) {
          await tx.userEvent.create({
            data: {
              tenantId,
              userId: order.userId,
              sessionId: `srv_order_${order.orderCode}`,
              eventType: UserEventType.PURCHASE,
              variantId: item.variantId,
              weightDefault: 10.0,
              source: 'server',
              payload: { orderId: order.id, qty: item.qty, lineTotalVnd: item.lineTotalVnd },
            },
          });
        }
      }

      return updated;
    });
  }

  async cancelMerchantOrder(
    tenantId: string,
    orderId: string,
    dto: CancelOrderDto,
    actorId?: string,
  ) {
    return this.prismaTenant.runInTenant(tenantId, async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: { items: true, reservations: true },
      });

      if (!order) {
        throw new NotFoundException({
          code: 'NOT_FOUND',
          message: 'Không tìm thấy đơn hàng cần hủy.',
        });
      }

      if (
        order.status !== OrderStatus.PENDING &&
        order.status !== OrderStatus.PAID &&
        order.status !== OrderStatus.PACKING
      ) {
        throw new ConflictException({
          code: 'INVALID_ORDER_TRANSITION',
          message: `Không thể hủy đơn đang ở trạng thái ${order.status}.`,
        });
      }

      const now = new Date();
      for (const res of order.reservations) {
        if (res.status === StockResStatus.RESERVED) {
          await tx.stockReservation.update({
            where: { id: res.id },
            data: { status: StockResStatus.RELEASED, releasedAt: now },
          });
          await tx.productVariant.update({
            where: { id: res.variantId },
            data: { reservedQty: { decrement: res.qty } },
          });
        }
      }

      if (order.status === OrderStatus.PAID || order.status === OrderStatus.PACKING) {
        for (const item of order.items) {
          const variant = await tx.productVariant.update({
            where: { id: item.variantId },
            data: { onHandQty: { increment: item.qty } },
          });
          await tx.inventoryTransaction.create({
            data: {
              tenantId,
              variantId: item.variantId,
              orderId: order.id,
              txType: InventoryTxType.CANCEL_REFUND,
              deltaQty: item.qty,
              balanceAfter: variant.onHandQty,
              note: `Hoàn kho do hủy đơn ${order.orderCode}: ${dto.reason}`,
              createdBy: actorId ?? null,
            },
          });
        }
      }

      if (order.couponId) {
        await tx.coupon.updateMany({
          where: { id: order.couponId, usedCount: { gt: 0 } },
          data: { usedCount: { decrement: 1 } },
        });
      }

      const updated = await tx.order.update({
        where: { id: orderId },
        data: { status: OrderStatus.CANCELLED },
      });

      await tx.orderStatusHistory.create({
        data: {
          tenantId,
          orderId,
          fromStatus: order.status,
          toStatus: OrderStatus.CANCELLED,
          actorId: actorId ?? null,
          actorRole: 'TENANT_ADMIN',
          reason: dto.reason,
        },
      });

      return updated;
    });
  }

  async reconcilePartialMismatch(
    tenantId: string,
    orderId: string,
    dto: ReconcileOrderDto,
    actorId?: string,
  ) {
    return this.prismaTenant.runInTenant(tenantId, async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: { paymentTxs: true, items: true },
      });

      if (!order) {
        throw new NotFoundException({
          code: 'NOT_FOUND',
          message: 'Không tìm thấy đơn hàng để đối chiếu thanh toán.',
        });
      }

      const mismatchTx = order.paymentTxs.find((p) => p.status === PaymentStatus.PARTIAL_MISMATCH);
      if (!mismatchTx) {
        throw new BadRequestException({
          code: 'VALIDATION_ERROR',
          message: 'Đơn hàng này không có giao dịch PARTIAL_MISMATCH cần đối chiếu.',
        });
      }

      const now = new Date();
      await tx.paymentTransaction.update({
        where: { id: mismatchTx.id },
        data: { status: PaymentStatus.SUCCEEDED, processedAt: now },
      });

      const updated = await tx.order.update({
        where: { id: orderId },
        data: { status: OrderStatus.PAID, paidAt: now },
      });

      await tx.orderStatusHistory.create({
        data: {
          tenantId,
          orderId,
          fromStatus: order.status,
          toStatus: OrderStatus.PAID,
          actorId: actorId ?? null,
          actorRole: 'TENANT_ADMIN',
          reason: `Đối chiếu PARTIAL_MISMATCH thành công: ${dto.note}`,
        },
      });

      for (const item of order.items) {
        await tx.userEvent.create({
          data: {
            tenantId,
            userId: order.userId,
            sessionId: `srv_reconcile_${order.orderCode}`,
            eventType: UserEventType.PURCHASE,
            variantId: item.variantId,
            weightDefault: 10.0,
            source: 'server',
            payload: { orderId: order.id, reconciled: true },
          },
        });
      }

      return updated;
    });
  }

  async reviewExchangeRequest(
    tenantId: string,
    exchangeId: string,
    dto: ReviewExchangeRequestDto,
    actorId?: string,
    now = new Date(),
  ) {
    if (dto.status !== ExchangeStatus.APPROVED && dto.status !== ExchangeStatus.REJECTED) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Chỉ được duyệt APPROVED hoặc từ chối REJECTED yêu cầu đổi size.',
      });
    }

    return this.prismaTenant.runInTenant(tenantId, async (tx) => {
      const request = await tx.exchangeRequest.findUnique({
        where: { id: exchangeId },
        include: { order: true },
      });

      if (!request) {
        throw new NotFoundException({
          code: 'NOT_FOUND',
          message: 'Không tìm thấy yêu cầu đổi size.',
        });
      }

      if (
        dto.status === ExchangeStatus.APPROVED &&
        request.order.completedAt &&
        now.getTime() - request.order.completedAt.getTime() > SEVEN_DAYS_MS
      ) {
        throw new ConflictException({
          code: 'EXCHANGE_WINDOW_EXPIRED',
          message: 'Đơn hàng đã quá thời hạn đổi size 7 ngày kể từ khi hoàn tất (UC-23).',
        });
      }

      return tx.exchangeRequest.update({
        where: { id: exchangeId },
        data: {
          status: dto.status,
          reviewedBy: actorId ?? null,
          reviewedAt: now,
          reviewNote: dto.reviewNote ?? null,
        },
      });
    });
  }
}
