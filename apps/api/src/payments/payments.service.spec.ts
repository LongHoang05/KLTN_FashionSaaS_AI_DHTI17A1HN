import { UnauthorizedException } from '@nestjs/common';
import { createHmac } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import type { PrismaTenantService } from '../common/prisma-tenant.service.js';
import { PaymentEventsBus } from './payment-events.bus.js';
import { PaymentsService } from './payments.service.js';
import {
  buildVietQrQuicklinkSvgUrl,
  extractPaymentRefFromSePay,
  verifySePayWebhookAuth,
} from './vietqr.util.js';

function makeMockPrisma() {
  const tx = {
    paymentTransaction: { findUnique: vi.fn(), create: vi.fn() },
    order: { update: vi.fn() },
    stockReservation: { updateMany: vi.fn() },
    orderStatusHistory: { create: vi.fn() },
    userEvent: { createMany: vi.fn() },
  };
  const client = {
    paymentTransaction: { findUnique: vi.fn() },
    order: { findUnique: vi.fn() },
  };
  const prismaTenant = {
    client,
    runInTenant: vi.fn(async (_tenantId: string, fn: (t: typeof tx) => Promise<unknown>) => fn(tx)),
  } as unknown as PrismaTenantService;

  return { prismaTenant, client, tx };
}

describe('VietQR SVG-first & SePay Webhook (TC-PAY-01/02/03)', () => {
  it('builds VietQR Quicklink SVG URL without calling deprecated v2 API (TC-PAY-01)', () => {
    const url = buildVietQrQuicklinkSvgUrl({
      bankCode: 'MB',
      accountNo: '0900000001',
      accountName: 'URBAN BASIC',
      amountVnd: 389000,
      paymentRef: 'UB202612001',
    });

    expect(url).toContain('https://img.vietqr.io/image/MB-0900000001-compact2.svg?');
    expect(url).toContain('amount=389000');
    expect(url).toContain('addInfo=UB202612001');
    expect(extractPaymentRefFromSePay(null, 'Chuyen khoan UB202612001')).toBe('UB202612001');
  });

  it('verifies SePay HMAC-SHA256 raw body and Apikey header, rejecting invalid signatures (TC-PAY-02)', () => {
    const raw = Buffer.from(JSON.stringify({ id: 92704, transferAmount: 389000 }), 'utf8');
    const secret = 'test-sepay-secret';
    const sig = createHmac('sha256', secret).update(raw).digest('hex');

    expect(verifySePayWebhookAuth(raw, { signature: sig }, secret)).toBe(true);
    expect(verifySePayWebhookAuth(raw, { authorization: `Apikey ${secret}` }, secret)).toBe(true);
    expect(verifySePayWebhookAuth(raw, { signature: 'deadbeef' }, secret)).toBe(false);
    expect(verifySePayWebhookAuth(raw, {}, secret)).toBe(false);
  });

  it('rejects SePay webhook with HTTP 401 when signature is invalid', async () => {
    const { prismaTenant } = makeMockPrisma();
    const service = new PaymentsService(prismaTenant, new PaymentEventsBus());
    const raw = Buffer.from(JSON.stringify({ id: 92704, transferAmount: 389000 }), 'utf8');

    await expect(
      service.handleSePayWebhook(raw, { authorization: 'Apikey wrong-key' }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('handles duplicate sepay_tx_id idempotently with { success: true } without double-processing (TC-PAY-03)', async () => {
    const { prismaTenant, client } = makeMockPrisma();
    client.paymentTransaction.findUnique.mockResolvedValue({ id: 'existing', sepayTxId: '92704' });

    process.env.SEPAY_WEBHOOK_SECRET = 'unit-secret';
    const service = new PaymentsService(prismaTenant, new PaymentEventsBus());
    const raw = Buffer.from(
      JSON.stringify({ id: 92704, code: 'UB202612001', transferType: 'in', transferAmount: 389000 }),
      'utf8',
    );

    const res = await service.handleSePayWebhook(raw, { authorization: 'Apikey unit-secret' });

    expect(res).toEqual({ success: true });
    expect(prismaTenant.runInTenant).not.toHaveBeenCalled();
  });

  it('marks order PAID, commits stock, writes server-only PURCHASE event (BR-BEH-01) and emits SSE paid', async () => {
    const { prismaTenant, client, tx } = makeMockPrisma();
    const bus = new PaymentEventsBus();
    const emitSpy = vi.spyOn(bus, 'emit');

    client.paymentTransaction.findUnique.mockResolvedValue(null);
    client.order.findUnique.mockResolvedValue({
      id: '11111111-1111-4111-8111-111111111111',
      tenantId: 'aaaaaaaa-0000-0000-0000-000000000001',
      userId: '22222222-2222-4222-8222-222222222222',
      paymentRef: 'UB202612001',
      status: 'PENDING',
      totalVnd: 389000,
      items: [{ variantId: '33333333-3333-4333-8333-333333333333', qty: 1 }],
    });
    tx.paymentTransaction.findUnique.mockResolvedValue(null);

    process.env.SEPAY_WEBHOOK_SECRET = 'unit-secret';
    const service = new PaymentsService(prismaTenant, bus);
    const raw = Buffer.from(
      JSON.stringify({
        id: 92705,
        gateway: 'MBBank',
        code: 'UB202612001',
        transferType: 'in',
        transferAmount: 389000,
      }),
      'utf8',
    );

    const res = await service.handleSePayWebhook(raw, { authorization: 'Apikey unit-secret' });

    expect(res).toEqual({ success: true });
    expect(tx.order.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: 'PAID' }) }),
    );
    expect(tx.userEvent.createMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: [
          expect.objectContaining({
            eventType: 'PURCHASE',
            source: 'server',
            weightDefault: 10.0,
          }),
        ],
      }),
    );
    expect(emitSpy).toHaveBeenCalledWith(
      '11111111-1111-4111-8111-111111111111',
      expect.objectContaining({ event: 'paid' }),
    );
  });

  it('flags PARTIAL_MISMATCH and emits SSE partial_mismatch when transferAmount differs', async () => {
    const { prismaTenant, client, tx } = makeMockPrisma();
    const bus = new PaymentEventsBus();
    const emitSpy = vi.spyOn(bus, 'emit');

    client.paymentTransaction.findUnique.mockResolvedValue(null);
    client.order.findUnique.mockResolvedValue({
      id: '11111111-1111-4111-8111-111111111112',
      tenantId: 'aaaaaaaa-0000-0000-0000-000000000001',
      userId: '22222222-2222-4222-8222-222222222222',
      paymentRef: 'UB202612002',
      status: 'PENDING',
      totalVnd: 389000,
      items: [],
    });
    tx.paymentTransaction.findUnique.mockResolvedValue(null);

    process.env.SEPAY_WEBHOOK_SECRET = 'unit-secret';
    const service = new PaymentsService(prismaTenant, bus);
    const raw = Buffer.from(
      JSON.stringify({
        id: 92706,
        code: 'UB202612002',
        transferType: 'in',
        transferAmount: 300000,
      }),
      'utf8',
    );

    const res = await service.handleSePayWebhook(raw, { authorization: 'Apikey unit-secret' });

    expect(res).toEqual({ success: true });
    expect(tx.paymentTransaction.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'PARTIAL_MISMATCH', amountVnd: 300000 }),
      }),
    );
    expect(tx.userEvent.createMany).not.toHaveBeenCalled();
    expect(emitSpy).toHaveBeenCalledWith(
      '11111111-1111-4111-8111-111111111112',
      expect.objectContaining({ event: 'partial_mismatch' }),
    );
  });
});
