import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { PaymentSseEvent } from '@kltn/contracts/sse-events';
import type { JwtUserPayload } from '../auth/auth.types.js';
import { PrismaTenantService } from '../common/prisma-tenant.service.js';
import { PaymentEventsBus } from './payment-events.bus.js';
import {
  buildVietQrQuicklinkSvgUrl,
  extractPaymentRefFromSePay,
  verifySePayWebhookAuth,
  type SePayAuthHeaders,
} from './vietqr.util.js';

export interface SePayWebhookPayload {
  id: number | string;
  gateway?: string;
  transactionDate?: string;
  accountNumber?: string;
  subAccount?: string;
  code?: string | null;
  content?: string;
  transferType?: string;
  transferAmount: number;
  accumulated?: number;
  referenceCode?: string;
  description?: string;
}

export interface OrderVietQrResponse {
  orderId: string;
  orderCode: string;
  paymentRef: string;
  status: string;
  totalVnd: number;
  bankCode: string;
  accountNo: string;
  accountName: string;
  qrSvgUrl: string;
  expiresAt: string;
}

@Injectable()
export class PaymentsService {
  constructor(
    private readonly prismaTenant: PrismaTenantService,
    private readonly eventsBus: PaymentEventsBus,
  ) {}

  async getVietQrForOrder(orderId: string, user: JwtUserPayload): Promise<OrderVietQrResponse> {
    if (!user.tenantId) {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'Phiên đăng nhập không gắn với cửa hàng hợp lệ',
      });
    }

    const { order, tenant } = await this.prismaTenant.runInTenant(user.tenantId, async (tx) => {
      const foundOrder = await tx.order.findUnique({ where: { id: orderId } });
      const foundTenant = await tx.tenant.findUnique({ where: { id: user.tenantId! } });
      return { order: foundOrder, tenant: foundTenant };
    });

    if (!order || !tenant) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'Không tìm thấy đơn hàng yêu cầu',
      });
    }

    if (user.role === 'CUSTOMER' && order.userId !== user.sub) {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'Bạn không có quyền truy cập thông tin thanh toán của đơn hàng này',
      });
    }

    const bankCode = tenant.bankCode ?? 'MB';
    const accountNo = tenant.bankAccountNo ?? '0900000001';
    const accountName = tenant.bankAccountName ?? tenant.name;

    return {
      orderId: order.id,
      orderCode: order.orderCode,
      paymentRef: order.paymentRef,
      status: order.status,
      totalVnd: order.totalVnd,
      bankCode,
      accountNo,
      accountName,
      qrSvgUrl: buildVietQrQuicklinkSvgUrl({
        bankCode,
        accountNo,
        accountName,
        amountVnd: order.totalVnd,
        paymentRef: order.paymentRef,
      }),
      expiresAt: order.expiresAt.toISOString(),
    };
  }

  async getInitialSseEvent(
    orderId: string,
    user: JwtUserPayload,
  ): Promise<PaymentSseEvent> {
    const info = await this.getVietQrForOrder(orderId, user);
    if (info.status === 'PAID') {
      return {
        event: 'paid',
        data: {
          orderId: info.orderId,
          status: 'PAID',
          sepayTxId: '',
          paidAt: new Date().toISOString(),
        },
      };
    }
    if (info.status === 'CANCELLED') {
      return {
        event: 'expired',
        data: {
          orderId: info.orderId,
          status: 'CANCELLED',
          reason: 'TTL_15M_EXPIRED',
        },
      };
    }
    return {
      event: 'qr_status',
      data: {
        orderId: info.orderId,
        status: 'PENDING',
        paymentRef: info.paymentRef,
        totalVnd: info.totalVnd,
        expiresAt: info.expiresAt,
      },
    };
  }

  /**
   * Processes SePay webhook with raw-body HMAC-SHA256 / Apikey verification,
   * UNIQUE(sepay_tx_id) idempotency, server-only PURCHASE event (BR-BEH-01),
   * and live SSE notification. Always returns `{ success: true }` when valid.
   */
  async handleSePayWebhook(
    rawBody: Buffer,
    headers: SePayAuthHeaders,
  ): Promise<{ success: true }> {
    const secret = process.env.SEPAY_WEBHOOK_SECRET ?? 'dev-sepay-webhook-secret';
    if (!verifySePayWebhookAuth(rawBody, headers, secret)) {
      throw new UnauthorizedException({
        code: 'SEPAY_SIGNATURE_INVALID',
        message: 'Chữ ký HMAC-SHA256 hoặc API Key SePay không hợp lệ',
      });
    }

    let payload: SePayWebhookPayload;
    try {
      payload = JSON.parse(rawBody.toString('utf8')) as SePayWebhookPayload;
    } catch {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Payload JSON SePay không hợp lệ',
      });
    }

    if (payload.id === undefined || payload.id === null) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Thiếu trường id giao dịch SePay',
      });
    }

    // Ignore outgoing transfers while still acknowledging HTTP 200 to SePay
    if (payload.transferType && payload.transferType.toLowerCase() !== 'in') {
      return { success: true };
    }

    const sepayTxId = String(payload.id).trim();
    const existingTx = await this.prismaTenant.client.paymentTransaction.findUnique({
      where: { sepayTxId },
    });
    if (existingTx) {
      // Idempotent duplicate delivery -> acknowledge immediately without double processing
      return { success: true };
    }

    const paymentRef = extractPaymentRefFromSePay(payload.code, payload.content);
    if (!paymentRef) {
      return { success: true };
    }

    const order = await this.prismaTenant.client.order.findUnique({
      where: { paymentRef },
      include: { items: true },
    });
    if (!order) {
      return { success: true };
    }

    const receivedVnd = Math.round(Number(payload.transferAmount ?? 0));
    const now = new Date();
    const isExactAmount = receivedVnd === order.totalVnd;

    const outcome = await this.prismaTenant.runInTenant(order.tenantId, async (tx) => {
      const duplicateInsideTx = await tx.paymentTransaction.findUnique({
        where: { sepayTxId },
      });
      if (duplicateInsideTx) {
        return { kind: 'DUPLICATE' as const };
      }

      if (isExactAmount && order.status === 'PENDING') {
        await tx.paymentTransaction.create({
          data: {
            tenantId: order.tenantId,
            orderId: order.id,
            sepayTxId,
            paymentRef,
            amountVnd: receivedVnd,
            status: 'SUCCEEDED',
            bankCode: payload.gateway ?? null,
            transferContent: payload.content ?? null,
            rawPayload: payload as unknown as Prisma.InputJsonValue,
            processedAt: now,
          },
        });

        await tx.order.update({
          where: { id: order.id },
          data: { status: 'PAID', paidAt: now },
        });

        await tx.stockReservation.updateMany({
          where: { orderId: order.id, status: 'RESERVED' },
          data: { status: 'CONSUMED' },
        });

        await tx.orderStatusHistory.create({
          data: {
            tenantId: order.tenantId,
            orderId: order.id,
            fromStatus: 'PENDING',
            toStatus: 'PAID',
            actorRole: 'SYSTEM_SEPAY',
            reason: `Xác nhận thanh toán SePay #${sepayTxId}`,
          },
        });

        // BR-BEH-01: ONLY server writes PURCHASE events upon verified payment!
        if (order.items.length > 0) {
          await tx.userEvent.createMany({
            data: order.items.map((item) => ({
              tenantId: order.tenantId,
              userId: order.userId,
              sessionId: `sepay:${sepayTxId}`,
              variantId: item.variantId,
              eventType: 'PURCHASE',
              weightDefault: 10.0,
              source: 'server',
              payload: { orderId: order.id, sepayTxId, qty: item.qty },
            })),
          });
        }

        return { kind: 'PAID' as const };
      }

      // Amount mismatch -> flag PARTIAL_MISMATCH for Merchant reconciliation (SCR-15)
      await tx.paymentTransaction.create({
        data: {
          tenantId: order.tenantId,
          orderId: order.id,
          sepayTxId,
          paymentRef,
          amountVnd: receivedVnd,
          status: 'PARTIAL_MISMATCH',
          bankCode: payload.gateway ?? null,
          transferContent: payload.content ?? null,
          rawPayload: payload as unknown as Prisma.InputJsonValue,
          processedAt: now,
        },
      });

      if (order.status === 'PENDING') {
        await tx.orderStatusHistory.create({
          data: {
            tenantId: order.tenantId,
            orderId: order.id,
            fromStatus: 'PENDING',
            toStatus: 'PENDING',
            actorRole: 'SYSTEM_SEPAY',
            reason: `Lệch số tiền SePay #${sepayTxId} (PARTIAL_MISMATCH): nhận ${receivedVnd}đ / cần ${order.totalVnd}đ`,
          },
        });
      }

      return { kind: 'MISMATCH' as const };
    });

    if (outcome.kind === 'PAID') {
      this.eventsBus.emit(order.id, {
        event: 'paid',
        data: {
          orderId: order.id,
          status: 'PAID',
          sepayTxId,
          paidAt: now.toISOString(),
        },
      });
    } else if (outcome.kind === 'MISMATCH') {
      this.eventsBus.emit(order.id, {
        event: 'partial_mismatch',
        data: {
          orderId: order.id,
          status: 'PARTIAL_MISMATCH',
          receivedVnd,
          expectedVnd: order.totalVnd,
        },
      });
    }

    return { success: true };
  }
}
