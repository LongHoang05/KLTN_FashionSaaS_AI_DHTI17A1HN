'use client';

import Link from 'next/link';
import { Check, CheckCircle2, Copy, QrCode, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui';
import { formatVnd } from '@/lib/format';
import type { CreatedOrderState } from './checkout-helpers';

export interface CheckoutPaymentPanelProps {
  tenantSlug: string;
  currentStep: 1 | 2 | 3;
  itemCount: number;
  subtotalVnd: number;
  discountVnd: number;
  totalVnd: number;
  submitting: boolean;
  activeOrder: CreatedOrderState | null;
  sseStatus: 'idle' | 'listening' | 'paid' | 'partial_mismatch' | 'expired';
  copiedField: string | null;
  onContinueToShipping: () => void;
  onCopy: (key: string, value: string) => void;
}

export function CheckoutPaymentPanel({
  tenantSlug,
  currentStep,
  itemCount,
  subtotalVnd,
  discountVnd,
  totalVnd,
  submitting,
  activeOrder,
  sseStatus,
  copiedField,
  onContinueToShipping,
  onCopy,
}: CheckoutPaymentPanelProps) {
  return (
    <aside className="lg:sticky lg:top-24 lg:col-span-5">
      <div className="flex flex-col gap-5 rounded-[8px] border border-border bg-surface-subtle p-5 sm:p-6">
        <div className="flex flex-col gap-2 border-b border-border pb-4 text-sm">
          <div className="flex items-center justify-between text-muted-foreground">
            <span>Tạm tính</span>
            <span className="font-mono tabular-nums text-foreground">{formatVnd(subtotalVnd)}</span>
          </div>
          <div className="flex items-center justify-between text-muted-foreground">
            <span>Giảm giá voucher</span>
            <span className="font-mono tabular-nums text-success">
              {discountVnd > 0 ? `−${formatVnd(discountVnd)}` : '0 ₫'}
            </span>
          </div>
          <div className="flex items-center justify-between pt-2 text-base font-semibold text-foreground">
            <span>Tổng thanh toán</span>
            <span className="font-mono tabular-nums">
              {formatVnd(activeOrder?.totalVnd ?? totalVnd)}
            </span>
          </div>
        </div>

        {!activeOrder ? (
          currentStep === 1 ? (
            <>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Kiểm tra lại sản phẩm, số lượng và mã giảm giá trước khi chuyển sang bước nhập thông
                tin giao hàng.
              </p>

              <Button
                type="button"
                variant="primary"
                size="lg"
                disabled={itemCount === 0}
                onClick={onContinueToShipping}
                className="w-full"
              >
                Tiếp tục giao hàng →
              </Button>
            </>
          ) : (
            <>
              <div className="flex flex-col items-center gap-2 rounded-[8px] border border-dashed border-border bg-surface p-6 text-center text-sm text-muted-foreground">
                <QrCode className="h-8 w-8 text-accent" aria-hidden="true" />
                <p className="font-medium text-foreground">
                  Mã VietQR động sẽ tạo sau khi đặt đơn
                </p>
                <p className="text-xs">
                  Dùng VietQR Quicklink SVG-first (Napas 24/7) &amp; webhook SePay xác nhận tự động
                  qua SSE.
                </p>
              </div>

              <Button
                type="submit"
                form="checkout-form"
                variant="primary"
                size="lg"
                disabled={submitting || itemCount === 0}
                className="w-full"
              >
                {submitting ? 'Đang tạo đơn & sinh VietQR...' : 'Tạo đơn & lấy mã VietQR'}
              </Button>
            </>
          )
        ) : activeOrder.status === 'PAID' ? (
          <div className="flex flex-col items-center gap-3 rounded-[8px] border border-success/40 bg-surface p-6 text-center">
            <CheckCircle2 className="h-10 w-10 text-success" aria-hidden="true" />
            <h2 className="font-display text-lg font-semibold text-foreground">
              Thanh toán thành công!
            </h2>
            <p className="font-mono text-xs text-muted-foreground">
              Mã đơn: {activeOrder.orderCode}
            </p>
            <Link href={`/s/${tenantSlug}/orders`} className="w-full">
              <Button variant="primary" className="w-full">
                Xem đơn hàng của tôi
              </Button>
            </Link>
          </div>
        ) : (
          <>
            <div className="flex flex-col items-center gap-2 rounded-[8px] border border-border bg-surface p-4">
              {activeOrder.vietqrSvgUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={activeOrder.vietqrSvgUrl}
                  alt={`Mã VietQR thanh toán đơn ${activeOrder.orderCode}`}
                  className="h-56 w-56 object-contain"
                />
              ) : (
                <div className="flex h-44 w-44 items-center justify-center rounded-[6px] bg-surface-subtle text-center text-xs text-muted-foreground">
                  Chưa nhận được URL VietQR từ API
                </div>
              )}
              <span className="font-mono text-xs font-medium text-primary">
                VietQR · Napas 24/7
              </span>
            </div>

            <div className="flex flex-col gap-2.5 rounded-[8px] border border-border bg-surface p-4 text-[13px]">
              {[
                { key: 'bank', label: 'Ngân hàng', value: activeOrder.bankCode ?? '—' },
                {
                  key: 'acc',
                  label: 'Số tài khoản',
                  value: activeOrder.bankAccountNo ?? '—',
                  mono: true,
                },
                {
                  key: 'name',
                  label: 'Chủ tài khoản',
                  value: activeOrder.bankAccountName ?? '—',
                },
                {
                  key: 'amount',
                  label: 'Số tiền',
                  value: formatVnd(activeOrder.totalVnd),
                  mono: true,
                  copyValue: String(activeOrder.totalVnd),
                },
                {
                  key: 'ref',
                  label: 'Nội dung CK',
                  value: activeOrder.paymentRef,
                  mono: true,
                },
              ].map((row) => (
                <div key={row.key} className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">{row.label}</span>
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`${row.mono ? 'font-mono font-semibold tabular-nums' : 'font-medium'} text-foreground`}
                    >
                      {row.value}
                    </span>
                    {row.value !== '—' ? (
                      <button
                        type="button"
                        aria-label={`Sao chép ${row.label}`}
                        onClick={() => onCopy(row.key, row.copyValue ?? row.value)}
                        className="cursor-pointer rounded-[4px] p-1 text-muted-foreground hover:text-primary"
                      >
                        {copiedField === row.key ? (
                          <Check className="h-3.5 w-3.5 text-success" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>

            <div
              role="status"
              className="flex items-center gap-2.5 rounded-[6px] border border-border bg-surface px-3.5 py-2.5 text-[13px] text-foreground"
            >
              <span
                className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                  sseStatus === 'partial_mismatch'
                    ? 'bg-danger'
                    : sseStatus === 'expired'
                      ? 'bg-muted-foreground'
                      : 'animate-pulse bg-accent'
                }`}
                aria-hidden="true"
              />
              <span>
                {sseStatus === 'partial_mismatch'
                  ? 'Số tiền chuyển chưa khớp — cửa hàng sẽ đối chiếu thủ công.'
                  : sseStatus === 'expired'
                    ? 'Đơn hàng đã hết hạn 15 phút và tự động nhả tồn kho.'
                    : 'Đang lắng nghe xác nhận tự động từ SePay — không cần tải lại trang'}
              </span>
            </div>

            <Link href={`/s/${tenantSlug}/orders`} className="w-full">
              <Button variant="primary" className="w-full">
                Xem trạng thái trong Đơn của tôi
              </Button>
            </Link>
          </>
        )}

        <p className="flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground">
          <ShieldCheck className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
          <span>Giao dịch bảo mật · Tự động nhả kho nếu quá hạn 15 phút</span>
        </p>
      </div>
    </aside>
  );
}
