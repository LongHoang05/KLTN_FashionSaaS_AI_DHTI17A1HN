'use client';

import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, RefreshCcw, XCircle } from 'lucide-react';
import {
  Badge,
  Button,
  EmptyState,
  ErrorFallbackState,
  Input,
  Modal,
  Skeleton,
} from '@/components/ui';
import { formatVnd } from '@/lib/format';
import { merchantFetch } from './dashboard-api';
import { useDashboardSession } from './dashboard-context';

interface OrderRow {
  id: string;
  orderCode: string;
  paymentRef: string;
  status: string;
  totalVnd: number;
  shippingName: string;
  shippingPhone: string;
  shippingAddress: string;
  trackingCode: string | null;
  createdAt: string;
  items: Array<{ id: string; productName: string; sku: string; size: string; qty: number }>;
  paymentTxs: Array<{ id: string; status: string; amountVnd: number; sepayTxId: string }>;
  exchangeRequests: Array<{
    id: string;
    status: string;
    reason: string;
    requestedVariant: { sku: string; colorName: string; size: string };
  }>;
}

const NEXT_STATUS_ACTION: Record<string, { next: string; label: string }> = {
  PAID: { next: 'PACKING', label: 'Đóng gói (PACKING)' },
  PACKING: { next: 'SHIPPING', label: 'Giao vận (SHIPPING)' },
  SHIPPING: { next: 'COMPLETED', label: 'Hoàn tất (COMPLETED)' },
};

const FILTER_STATUSES = ['ALL', 'PENDING', 'PAID', 'PACKING', 'SHIPPING', 'COMPLETED', 'CANCELLED'];

export function OrdersManagerView() {
  const session = useDashboardSession();
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [filter, setFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [cancelOrder, setCancelOrder] = useState<OrderRow | null>(null);
  const [cancelReason, setCancelReason] = useState('Khách yêu cầu hủy trước khi giao vận');
  const [submitting, setSubmitting] = useState(false);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = filter === 'ALL' ? '' : `?status=${filter}`;
      const res = await merchantFetch<OrderRow[]>(`/merchant/orders${qs}`, {
        tenantId: session.tenantId,
        accessToken: session.accessToken,
      });
      setOrders(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải danh sách đơn hàng.');
    } finally {
      setLoading(false);
    }
  }, [session.tenantId, session.accessToken, filter]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  async function handleAdvanceStatus(orderId: string, nextStatus: string) {
    setActionError(null);
    try {
      await merchantFetch(`/merchant/orders/${orderId}/status`, {
        tenantId: session.tenantId,
        accessToken: session.accessToken,
        actorId: session.actorId,
        method: 'PATCH',
        body: { status: nextStatus },
      });
      await loadOrders();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Không thể chuyển trạng thái đơn.');
    }
  }

  async function handleConfirmCancel() {
    if (!cancelOrder) return;
    setSubmitting(true);
    setActionError(null);
    try {
      await merchantFetch(`/merchant/orders/${cancelOrder.id}/cancel`, {
        tenantId: session.tenantId,
        accessToken: session.accessToken,
        actorId: session.actorId,
        method: 'POST',
        body: { reason: cancelReason.trim() || 'Hủy từ Merchant Dashboard' },
      });
      setCancelOrder(null);
      await loadOrders();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Không thể hủy đơn hàng.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleReconcile(orderId: string) {
    setActionError(null);
    try {
      await merchantFetch(`/merchant/orders/${orderId}/reconcile`, {
        tenantId: session.tenantId,
        accessToken: session.accessToken,
        actorId: session.actorId,
        method: 'POST',
        body: { note: 'Xác nhận khách đã chuyển bổ sung đủ tiền' },
      });
      await loadOrders();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Đối chiếu thanh toán thất bại.');
    }
  }

  async function handleReviewExchange(exchangeId: string, status: 'APPROVED' | 'REJECTED') {
    setActionError(null);
    try {
      await merchantFetch(`/merchant/exchange-requests/${exchangeId}`, {
        tenantId: session.tenantId,
        accessToken: session.accessToken,
        actorId: session.actorId,
        method: 'PATCH',
        body: {
          status,
          reviewNote: status === 'APPROVED' ? 'Đã duyệt đổi size <= 7 ngày' : 'Không đạt điều kiện đổi size',
        },
      });
      await loadOrders();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Không thể duyệt yêu cầu đổi size.');
    }
  }

  if (loading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (error) {
    return (
      <ErrorFallbackState
        code="ORDERS_LOAD_FAILED"
        title="Không thể tải danh sách đơn hàng"
        description={error}
        action={
          <Button variant="outline" size="sm" onClick={() => void loadOrders()}>
            <RefreshCcw className="h-4 w-4" />
            <span>Thử lại</span>
          </Button>
        }
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-3 border-b border-border pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Quản lý Đơn hàng, Đối chiếu VietQR &amp; Đổi size
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Tiến trình SM-03 (`PAID → PACKING → SHIPPING → COMPLETED`), đối chiếu `PARTIAL_MISMATCH`
            và duyệt đổi size trong 7 ngày
          </p>
        </div>
        <Button variant="outline" onClick={() => void loadOrders()}>
          <RefreshCcw className="h-4 w-4" />
          <span>Làm mới</span>
        </Button>
      </header>

      {actionError ? (
        <div className="rounded-md border border-danger/40 bg-surface-subtle px-4 py-3 text-sm text-danger">
          {actionError}
        </div>
      ) : null}

      {/* Status Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {FILTER_STATUSES.map((st) => (
          <Button
            key={st}
            variant={filter === st ? 'primary' : 'outline'}
            size="sm"
            onClick={() => setFilter(st)}
            className="rounded-full"
          >
            {st === 'ALL' ? 'Tất cả' : st}
          </Button>
        ))}
      </div>

      {orders.length === 0 ? (
        <EmptyState
          title="Không có đơn hàng nào khớp bộ lọc"
          description="Thử chọn trạng thái khác hoặc chờ khách hàng hoàn tất đơn mới trên Storefront."
        />
      ) : (
        <div className="flex flex-col gap-4">
          {orders.map((order) => {
            const nextAction = NEXT_STATUS_ACTION[order.status];
            const hasPartialMismatch = order.paymentTxs.some(
              (tx) => tx.status === 'PARTIAL_MISMATCH',
            );
            const canCancel =
              order.status === 'PENDING' ||
              order.status === 'PAID' ||
              order.status === 'PACKING';

            return (
              <article
                key={order.id}
                className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-semibold text-primary">
                        {order.orderCode}
                      </span>
                      <Badge variant={order.status === 'COMPLETED' || order.status === 'PAID' ? 'success' : order.status === 'CANCELLED' ? 'danger' : 'warning'}>
                        {order.status}
                      </Badge>
                      <span className="font-mono text-xs text-muted-foreground">
                        CK: {order.paymentRef}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {order.shippingName} · {order.shippingPhone} · {order.shippingAddress}
                    </p>
                  </div>
                  <p className="font-mono text-lg font-semibold tabular-nums text-foreground">
                    {formatVnd(order.totalVnd)}
                  </p>
                </div>

                {/* Items */}
                <ul className="space-y-1 text-sm text-foreground">
                  {order.items.map((item) => (
                    <li key={item.id} className="flex flex-wrap justify-between gap-2">
                      <span>
                        {item.productName} · Size {item.size} × {item.qty}
                      </span>
                      <span className="font-mono text-xs text-muted-foreground">{item.sku}</span>
                    </li>
                  ))}
                </ul>

                {/* PARTIAL_MISMATCH Alert */}
                {hasPartialMismatch ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-danger/40 bg-surface-subtle p-3">
                    <div className="flex items-center gap-2 text-xs text-danger">
                      <AlertTriangle className="h-4 w-4 shrink-0" />
                      <span>Phát hiện giao dịch chuyển thiếu tiền (`PARTIAL_MISMATCH`) — cần đối chiếu thủ công.</span>
                    </div>
                    <Button variant="primary" size="sm" onClick={() => void handleReconcile(order.id)}>
                      Đối chiếu sang PAID
                    </Button>
                  </div>
                ) : null}

                {/* Size Exchange Requests */}
                {order.exchangeRequests.map((ex) => (
                  <div
                    key={ex.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-warning/40 bg-surface-subtle p-3 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-foreground">
                        Yêu cầu đổi size → {ex.requestedVariant.sku} ({ex.requestedVariant.size}) ·{' '}
                        <span className="font-mono">{ex.status}</span>
                      </p>
                      <p className="text-muted-foreground">Lý do: {ex.reason}</p>
                    </div>
                    {ex.status === 'PENDING_REVIEW' ? (
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => void handleReviewExchange(ex.id, 'REJECTED')}
                        >
                          <XCircle className="h-4 w-4 text-danger" />
                          <span>Từ chối</span>
                        </Button>
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => void handleReviewExchange(ex.id, 'APPROVED')}
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          <span>Duyệt đổi size</span>
                        </Button>
                      </div>
                    ) : null}
                  </div>
                ))}

                {/* Action Footer */}
                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  {canCancel ? (
                    <Button variant="outline" size="sm" onClick={() => setCancelOrder(order)}>
                      Hủy đơn &amp; hoàn kho
                    </Button>
                  ) : null}
                  {nextAction ? (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => void handleAdvanceStatus(order.id, nextAction.next)}
                    >
                      {nextAction.label}
                    </Button>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Cancel Confirmation Modal */}
      <Modal
        open={Boolean(cancelOrder)}
        onClose={() => setCancelOrder(null)}
        title={`Hủy đơn ${cancelOrder?.orderCode ?? ''}`}
        description="Hệ thống sẽ nhả tồn kho giữ chỗ (hoặc ghi sổ CANCEL_REFUND) và hoàn lại lượt dùng voucher."
      >
        <div className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-foreground">Lý do hủy đơn</label>
            <Input value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCancelOrder(null)}>
              Đóng
            </Button>
            <Button variant="danger" disabled={submitting} onClick={() => void handleConfirmCancel()}>
              {submitting ? 'Đang hủy...' : 'Xác nhận hủy đơn'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
