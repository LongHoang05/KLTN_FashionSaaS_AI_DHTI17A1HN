import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DiscountType, OrderStatus, StockResStatus } from '@prisma/client';
import { randomBytes } from 'node:crypto';
import { PrismaTenantService } from '../common/prisma-tenant.service.js';
import { buildVietQrQuicklinkSvgUrl } from '../payments/vietqr.util.js';
import type { CreateCustomerOrderDto } from './store.dto.js';
import { StoreService } from './store.service.js';

export interface CustomerOrderItemSummary {
  id: string;
  variantId: string;
  productName: string;
  sku: string;
  colorName: string;
  size: string;
  unitPriceVnd: number;
  qty: number;
  lineTotalVnd: number;
}

export interface CreatedCustomerOrderResult {
  orderId: string;
  orderCode: string;
  status: OrderStatus;
  paymentRef: string;
  subtotalVnd: number;
  discountVnd: number;
  totalVnd: number;
  expiresAt: string;
  vietqrSvgUrl: string | null;
  bankCode: string | null;
  bankAccountNo: string | null;
  bankAccountName: string | null;
  items: CustomerOrderItemSummary[];
}

export interface CustomerOrderListItem {
  orderId: string;
  orderCode: string;
  status: OrderStatus;
  paymentRef: string;
  subtotalVnd: number;
  discountVnd: number;
  totalVnd: number;
  shippingName: string;
  shippingPhone: string;
  shippingAddress: string;
  expiresAt: string;
  paidAt: string | null;
  completedAt: string | null;
  createdAt: string;
  items: CustomerOrderItemSummary[];
}

const ORDER_TTL_MS = 15 * 60 * 1000;

function generateOrderSuffix(): string {
  return randomBytes(3).toString('hex').toUpperCase();
}

@Injectable()
export class StoreOrdersService {
  constructor(
    private readonly prismaTenant: PrismaTenantService,
    private readonly storeService: StoreService,
  ) {}

  async createOrder(
    slug: string | undefined,
    userId: string,
    dto: CreateCustomerOrderDto,
  ): Promise<CreatedCustomerOrderResult> {
    const tenantCtx = await this.storeService.resolveActiveTenantBySlug(slug);

    // Collapse duplicate variantId rows so stock check is accurate
    const qtyByVariant = new Map<string, number>();
    for (const row of dto.items) {
      qtyByVariant.set(row.variantId, (qtyByVariant.get(row.variantId) ?? 0) + row.qty);
    }
    const variantIds = Array.from(qtyByVariant.keys());

    return this.prismaTenant.runInTenant(tenantCtx.id, async (tx) => {
      const tenant = await tx.tenant.findUnique({
        where: { id: tenantCtx.id },
        select: {
          id: true,
          orderPrefix: true,
          bankCode: true,
          bankAccountNo: true,
          bankAccountName: true,
        },
      });
      if (!tenant) {
        throw new NotFoundException({
          code: 'NOT_FOUND',
          message: 'Không tìm thấy cửa hàng.',
        });
      }

      const variants = await tx.productVariant.findMany({
        where: {
          tenantId: tenant.id,
          id: { in: variantIds },
        },
        include: {
          product: {
            select: {
              name: true,
              status: true,
            },
          },
        },
      });

      const variantMap = new Map(variants.map((v) => [v.id, v]));
      let subtotalVnd = 0;

      const orderItemsData: Array<{
        tenantId: string;
        variantId: string;
        productName: string;
        sku: string;
        colorName: string;
        size: string;
        unitPriceVnd: number;
        qty: number;
        lineTotalVnd: number;
      }> = [];

      for (const [variantId, qty] of qtyByVariant.entries()) {
        const variant = variantMap.get(variantId);
        if (!variant || variant.product.status !== 'ACTIVE') {
          throw new NotFoundException({
            code: 'NOT_FOUND',
            message: `Sản phẩm/biến thể không tồn tại hoặc đã ngừng bán (${variantId}).`,
          });
        }

        const availableQty = Math.max(0, variant.onHandQty - variant.reservedQty);
        if (availableQty < qty) {
          throw new ConflictException({
            code: 'OUT_OF_STOCK',
            message: `Biến thể ${variant.sku} chỉ còn ${availableQty} sản phẩm khả dụng.`,
          });
        }

        const lineTotalVnd = variant.priceVnd * qty;
        subtotalVnd += lineTotalVnd;

        orderItemsData.push({
          tenantId: tenant.id,
          variantId: variant.id,
          productName: variant.product.name,
          sku: variant.sku,
          colorName: variant.colorName,
          size: variant.size,
          unitPriceVnd: variant.priceVnd,
          qty,
          lineTotalVnd,
        });
      }

      // Optional single coupon validation (UC-19)
      let couponId: string | null = null;
      let discountVnd = 0;
      const cleanCoupon = dto.couponCode?.trim().toUpperCase();
      if (cleanCoupon) {
        const now = new Date();
        const coupon = await tx.coupon.findUnique({
          where: {
            tenantId_code: {
              tenantId: tenant.id,
              code: cleanCoupon,
            },
          },
        });

        if (!coupon || !coupon.isActive) {
          throw new BadRequestException({
            code: 'VALIDATION_ERROR',
            message: `Mã giảm giá "${cleanCoupon}" không hợp lệ hoặc đã ngừng hoạt động.`,
          });
        }
        if (coupon.startsAt > now || (coupon.endsAt && coupon.endsAt < now)) {
          throw new BadRequestException({
            code: 'VALIDATION_ERROR',
            message: `Mã giảm giá "${cleanCoupon}" chưa tới hoặc đã hết thời gian áp dụng.`,
          });
        }
        if (coupon.maxUses !== null && coupon.usedCount >= coupon.maxUses) {
          throw new ConflictException({
            code: 'COUPON_EXHAUSTED',
            message: `Mã giảm giá "${cleanCoupon}" đã hết lượt sử dụng.`,
          });
        }
        if (subtotalVnd < coupon.minOrderVnd) {
          throw new BadRequestException({
            code: 'VALIDATION_ERROR',
            message: `Đơn tối thiểu ${coupon.minOrderVnd.toLocaleString('vi-VN')} ₫ để dùng mã "${cleanCoupon}".`,
          });
        }

        if (coupon.discountType === DiscountType.PERCENT) {
          const rawDiscount = Math.round((subtotalVnd * coupon.discountValue) / 100);
          discountVnd =
            coupon.maxDiscountVnd !== null
              ? Math.min(rawDiscount, coupon.maxDiscountVnd)
              : rawDiscount;
        } else {
          discountVnd = coupon.discountValue;
        }
        discountVnd = Math.min(subtotalVnd, Math.max(0, discountVnd));
        couponId = coupon.id;
      }

      const totalVnd = Math.max(0, subtotalVnd - discountVnd);
      const now = new Date();
      const ym = `${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
      const prefix = (tenant.orderPrefix || 'ORD').replace(/[^A-Z0-9]/gi, '').toUpperCase();
      const suffix = generateOrderSuffix();
      const orderCode = `${prefix}-${ym}-${suffix}`;
      const paymentRef = `${prefix}${ym}${suffix}`;
      const expiresAt = new Date(now.getTime() + ORDER_TTL_MS);

      const created = await tx.order.create({
        data: {
          tenantId: tenant.id,
          userId,
          couponId,
          orderCode,
          paymentRef,
          status: OrderStatus.PENDING,
          subtotalVnd,
          discountVnd,
          totalVnd,
          shippingName: dto.shippingName.trim(),
          shippingPhone: dto.shippingPhone.trim(),
          shippingAddress: dto.shippingAddress.trim(),
          note: dto.note?.trim() || null,
          expiresAt,
          items: {
            create: orderItemsData,
          },
          histories: {
            create: {
              tenantId: tenant.id,
              fromStatus: null,
              toStatus: OrderStatus.PENDING,
              actorId: userId,
              actorRole: 'CUSTOMER',
              reason: 'Khách hàng tạo đơn qua Storefront checkout',
            },
          },
          reservations: {
            create: orderItemsData.map((row) => ({
              tenantId: tenant.id,
              variantId: row.variantId,
              qty: row.qty,
              status: StockResStatus.RESERVED,
              expiresAt,
            })),
          },
        },
        include: {
          items: true,
        },
      });

      // Reserve stock on each variant (released automatically if expired/cancelled)
      for (const row of orderItemsData) {
        await tx.productVariant.update({
          where: { id: row.variantId },
          data: { reservedQty: { increment: row.qty } },
        });
      }

      if (couponId) {
        await tx.coupon.update({
          where: { id: couponId },
          data: { usedCount: { increment: 1 } },
        });
      }

      const hasBankConfig = Boolean(
        tenant.bankCode && tenant.bankAccountNo && tenant.bankAccountName,
      );
      const vietqrSvgUrl = hasBankConfig
        ? buildVietQrQuicklinkSvgUrl({
            bankCode: tenant.bankCode!,
            accountNo: tenant.bankAccountNo!,
            accountName: tenant.bankAccountName!,
            amountVnd: totalVnd,
            paymentRef,
          })
        : null;

      return {
        orderId: created.id,
        orderCode: created.orderCode,
        status: created.status,
        paymentRef: created.paymentRef,
        subtotalVnd: created.subtotalVnd,
        discountVnd: created.discountVnd,
        totalVnd: created.totalVnd,
        expiresAt: created.expiresAt.toISOString(),
        vietqrSvgUrl,
        bankCode: tenant.bankCode,
        bankAccountNo: tenant.bankAccountNo,
        bankAccountName: tenant.bankAccountName,
        items: created.items.map((item) => ({
          id: item.id,
          variantId: item.variantId,
          productName: item.productName,
          sku: item.sku,
          colorName: item.colorName,
          size: item.size,
          unitPriceVnd: item.unitPriceVnd,
          qty: item.qty,
          lineTotalVnd: item.lineTotalVnd,
        })),
      };
    });
  }

  async listCustomerOrders(
    slug: string | undefined,
    userId: string,
  ): Promise<CustomerOrderListItem[]> {
    const tenantCtx = await this.storeService.resolveActiveTenantBySlug(slug);

    return this.prismaTenant.runInTenant(tenantCtx.id, async (tx) => {
      const orders = await tx.order.findMany({
        where: {
          tenantId: tenantCtx.id,
          userId,
        },
        include: {
          items: true,
        },
        orderBy: { createdAt: 'desc' },
        take: 50,
      });

      return orders.map((order) => ({
        orderId: order.id,
        orderCode: order.orderCode,
        status: order.status,
        paymentRef: order.paymentRef,
        subtotalVnd: order.subtotalVnd,
        discountVnd: order.discountVnd,
        totalVnd: order.totalVnd,
        shippingName: order.shippingName,
        shippingPhone: order.shippingPhone,
        shippingAddress: order.shippingAddress,
        expiresAt: order.expiresAt.toISOString(),
        paidAt: order.paidAt ? order.paidAt.toISOString() : null,
        completedAt: order.completedAt ? order.completedAt.toISOString() : null,
        createdAt: order.createdAt.toISOString(),
        items: order.items.map((item) => ({
          id: item.id,
          variantId: item.variantId,
          productName: item.productName,
          sku: item.sku,
          colorName: item.colorName,
          size: item.size,
          unitPriceVnd: item.unitPriceVnd,
          qty: item.qty,
          lineTotalVnd: item.lineTotalVnd,
        })),
      }));
    });
  }

  async cancelCustomerOrder(
    slug: string | undefined,
    userId: string,
    orderId: string,
    reason?: string,
  ): Promise<{ orderId: string; orderCode: string; status: OrderStatus }> {
    const tenantCtx = await this.storeService.resolveActiveTenantBySlug(slug);

    return this.prismaTenant.runInTenant(tenantCtx.id, async (tx) => {
      const order = await tx.order.findFirst({
        where: {
          id: orderId,
          tenantId: tenantCtx.id,
          userId,
        },
        include: {
          reservations: {
            where: { status: StockResStatus.RESERVED },
          },
        },
      });

      if (!order) {
        throw new NotFoundException({
          code: 'NOT_FOUND',
          message: 'Không tìm thấy đơn hàng thuộc tài khoản của bạn.',
        });
      }

      if (order.status !== OrderStatus.PENDING) {
        throw new ConflictException({
          code: 'INVALID_ORDER_TRANSITION',
          message: 'Chỉ có thể hủy đơn hàng đang ở trạng thái PENDING.',
        });
      }

      const now = new Date();
      await tx.order.update({
        where: { id: order.id },
        data: { status: OrderStatus.CANCELLED },
      });

      await tx.orderStatusHistory.create({
        data: {
          tenantId: tenantCtx.id,
          orderId: order.id,
          fromStatus: OrderStatus.PENDING,
          toStatus: OrderStatus.CANCELLED,
          actorId: userId,
          actorRole: 'CUSTOMER',
          reason: reason?.trim() || 'Khách hàng chủ động hủy đơn PENDING',
        },
      });

      for (const resv of order.reservations) {
        await tx.stockReservation.update({
          where: { id: resv.id },
          data: { status: StockResStatus.RELEASED, releasedAt: now },
        });
        const variant = await tx.productVariant.findUnique({
          where: { id: resv.variantId },
          select: { id: true, reservedQty: true },
        });
        if (variant) {
          await tx.productVariant.update({
            where: { id: variant.id },
            data: { reservedQty: Math.max(0, variant.reservedQty - resv.qty) },
          });
        }
      }

      if (order.couponId) {
        const coupon = await tx.coupon.findUnique({
          where: { id: order.couponId },
          select: { id: true, usedCount: true },
        });
        if (coupon && coupon.usedCount > 0) {
          await tx.coupon.update({
            where: { id: coupon.id },
            data: { usedCount: coupon.usedCount - 1 },
          });
        }
      }

      return {
        orderId: order.id,
        orderCode: order.orderCode,
        status: OrderStatus.CANCELLED,
      };
    });
  }
}
