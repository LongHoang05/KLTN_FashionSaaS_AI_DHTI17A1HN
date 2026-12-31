'use client';

import type { FormEvent } from 'react';
import { Button, Modal } from '@/components/ui';
import { Input } from '@/components/ui/input';
import { formatVnd } from '@/lib/format';
import type { OrderRecord } from './orders-helpers';

export interface OrderCancelModalProps {
  order: OrderRecord | null;
  submitting: boolean;
  onClose: () => void;
  onConfirm: (order: OrderRecord) => void;
}

export function OrderCancelModal({
  order,
  submitting,
  onClose,
  onConfirm,
}: OrderCancelModalProps) {
  return (
    <Modal
      open={Boolean(order)}
      onClose={() => !submitting && onClose()}
      title={`Xác nhận hủy đơn #${order?.orderCode ?? ''}`}
      description="Hành động này không thể hoàn tác. Tồn kho đang giữ và mã giảm giá (nếu có) sẽ được hoàn lại ngay."
    >
      <div className="flex flex-col gap-4">
        {order ? (
          <div className="rounded-[6px] border border-border bg-surface-subtle p-3.5 text-sm">
            <p className="font-medium text-foreground">
              Tổng giá trị đơn:{' '}
              <span className="font-mono font-semibold tabular-nums">
                {formatVnd(order.totalVnd)}
              </span>
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {order.items.reduce((sum, item) => sum + item.qty, 0)} sản phẩm · Giao tới{' '}
              {order.shippingName} ({order.shippingPhone})
            </p>
          </div>
        ) : null}

        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="outline" disabled={submitting} onClick={onClose}>
            Giữ lại đơn
          </Button>
          <Button
            type="button"
            variant="primary"
            disabled={submitting || !order}
            onClick={() => order && onConfirm(order)}
            className="border-danger bg-danger text-primary-foreground hover:opacity-90"
          >
            {submitting ? 'Đang hủy...' : 'Xác nhận hủy đơn'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export interface OrderExchangeModalProps {
  order: OrderRecord | null;
  exchangeWindowDays: number;
  exchangeItemId: string;
  exchangeSize: string;
  exchangeReason: string;
  submitting: boolean;
  onClose: () => void;
  onItemChange: (value: string) => void;
  onSizeChange: (value: string) => void;
  onReasonChange: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

export function OrderExchangeModal({
  order,
  exchangeWindowDays,
  exchangeItemId,
  exchangeSize,
  exchangeReason,
  submitting,
  onClose,
  onItemChange,
  onSizeChange,
  onReasonChange,
  onSubmit,
}: OrderExchangeModalProps) {
  return (
    <Modal
      open={Boolean(order)}
      onClose={onClose}
      title={`Yêu cầu đổi size — Đơn #${order?.orderCode ?? ''}`}
      description={`Áp dụng trong vòng ${exchangeWindowDays} ngày kể từ khi nhận hàng (sản phẩm còn nguyên tem mác).`}
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="ex-item" className="text-xs font-medium text-foreground">
            Sản phẩm cần đổi
          </label>
          <select
            id="ex-item"
            value={exchangeItemId}
            onChange={(e) => onItemChange(e.target.value)}
            className="min-h-11 rounded-[6px] border border-border bg-surface px-3 text-sm text-foreground"
          >
            {(order?.items ?? []).map((item) => (
              <option key={item.id} value={item.id}>
                {item.productName} (Size hiện tại: {item.size})
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="ex-size" className="text-xs font-medium text-foreground">
            Đổi sang size
          </label>
          <select
            id="ex-size"
            value={exchangeSize}
            onChange={(e) => onSizeChange(e.target.value)}
            className="min-h-11 rounded-[6px] border border-border bg-surface px-3 font-mono text-sm text-foreground"
          >
            {['S', 'M', 'L', 'XL', 'XXL'].map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="ex-reason" className="text-xs font-medium text-foreground">
            Lý do đổi size *
          </label>
          <Input
            id="ex-reason"
            required
            value={exchangeReason}
            onChange={(e) => onReasonChange(e.target.value)}
            placeholder="Ví dụ: Hơi chật vai, muốn đổi lên 1 size"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" variant="primary" disabled={submitting}>
            {submitting ? 'Đang gửi...' : 'Gửi yêu cầu'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
