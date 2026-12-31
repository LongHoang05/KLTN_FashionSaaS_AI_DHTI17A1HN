'use client';

import { CheckCircle2, Package, Timer, XCircle } from 'lucide-react';
import { Button } from '@/components/ui';
import { formatVnd } from '@/lib/format';
import {
  type OrderRecord,
  PROGRESS_STEPS,
  formatCountdown,
  formatDateTime,
  getProgressIndex,
  getRemainingExchangeDays,
  getStatusBadgeClass,
} from './orders-helpers';

export interface OrderCardProps {
  order: OrderRecord;
  nowMs: number;
  exchangeWindowDays: number;
  submittingAction: boolean;
  onRequestCancel: (order: OrderRecord) => void;
  onRequestExchange: (order: OrderRecord) => void;
}

export function OrderCard({
  order,
  nowMs,
  exchangeWindowDays,
  submittingAction,
  onRequestCancel,
  onRequestExchange,
}: OrderCardProps) {
  const progressIdx = getProgressIndex(order.status);
  const remainingMs = new Date(order.expiresAt).getTime() - nowMs;
  const remainingExchangeDays = getRemainingExchangeDays(order.completedAt, exchangeWindowDays);
  const canExchange = order.status === 'COMPLETED' && remainingExchangeDays > 0;

  return (
    <article
      className={`flex flex-col gap-5 rounded-[8px] border bg-surface p-5 sm:p-6 ${
        order.status === 'PENDING' ? 'border-warning' : 'border-border'
      }`}
    >
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="font-mono text-sm font-semibold tabular-nums text-foreground">
            Đơn #{order.orderCode}
          </h2>
          <span className="text-muted-foreground" aria-hidden="true">
            •
          </span>
          <span className="font-mono text-xs tabular-nums text-muted-foreground">
            {formatDateTime(order.createdAt)}
          </span>
        </div>

        <span
          role="status"
          className={`inline-flex items-center gap-1.5 rounded-[4px] border px-3 py-1 font-mono text-xs font-medium tabular-nums ${getStatusBadgeClass(order.status)}`}
        >
          {order.status === 'PENDING' ? (
            <>
              <Timer className="h-4 w-4" aria-hidden="true" />
              <span>PENDING ({formatCountdown(remainingMs)})</span>
            </>
          ) : order.status === 'COMPLETED' ? (
            <>
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>COMPLETED</span>
            </>
          ) : order.status === 'CANCELLED' ? (
            <>
              <XCircle className="h-4 w-4" aria-hidden="true" />
              <span>CANCELLED</span>
            </>
          ) : (
            <>
              <Package className="h-4 w-4" aria-hidden="true" />
              <span>{order.status}</span>
            </>
          )}
        </span>
      </header>

      {/* 5-Step Progress Bar for non-cancelled orders */}
      {progressIdx >= 0 ? (
        <div className="grid grid-cols-5 gap-2 py-1" aria-label="Tiến trình đơn hàng">
          {PROGRESS_STEPS.map((step, idx) => {
            const done = idx <= progressIdx;
            return (
              <div key={step.status} className="flex flex-col items-center gap-1.5">
                <span className={`h-3 w-3 rounded-full ${done ? 'bg-success' : 'bg-border'}`} />
                <span
                  className={`text-center font-mono text-[10px] sm:text-[11px] ${
                    done ? 'font-semibold text-foreground' : 'text-muted-foreground'
                  }`}
                >
                  {step.label}
                </span>
              </div>
            );
          })}
        </div>
      ) : null}

      {/* Items Snapshot */}
      <div className="divide-y divide-border rounded-[6px] border border-border bg-surface-subtle/50 px-4">
        {order.items.map((item) => (
          <div
            key={item.id}
            className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
          >
            <div className="min-w-0">
              <p className="font-medium text-foreground">
                {item.productName}{' '}
                <span className="font-mono text-xs text-muted-foreground">
                  ({item.size}) × {item.qty}
                </span>
              </p>
              <p className="font-mono text-[11px] text-muted-foreground">
                SKU: {item.sku} · {item.colorName}
              </p>
            </div>
            <span className="font-mono font-semibold tabular-nums text-foreground">
              {formatVnd(item.lineTotalVnd)}
            </span>
          </div>
        ))}
      </div>

      {/* Footer: Total + Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-4">
        <div className="text-sm">
          <p className="text-muted-foreground">
            Tổng thanh toán:{' '}
            <span className="font-mono text-base font-semibold tabular-nums text-foreground">
              {formatVnd(order.totalVnd)}
            </span>
          </p>
          <p className="text-xs text-muted-foreground">
            Giao tới: {order.shippingName} · {order.shippingPhone} · {order.shippingAddress}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {order.status === 'PENDING' ? (
            <Button
              type="button"
              variant="outline"
              disabled={submittingAction}
              onClick={() => onRequestCancel(order)}
            >
              Hủy đơn
            </Button>
          ) : null}

          {canExchange ? (
            <Button type="button" variant="primary" onClick={() => onRequestExchange(order)}>
              Yêu cầu đổi size (còn {remainingExchangeDays} ngày)
            </Button>
          ) : null}
        </div>
      </div>
    </article>
  );
}
