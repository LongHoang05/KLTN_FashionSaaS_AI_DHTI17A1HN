'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Package,
  RefreshCcw,
  ShieldCheck,
  ShoppingBag,
  Timer,
  XCircle,
} from 'lucide-react';
import {
  AuthQuotaGuardBanner,
  Button,
  EmptyState,
  ErrorFallbackState,
  Modal,
} from '@/components/ui';
import { Input } from '@/components/ui/input';
import { formatVnd } from '@/lib/format';
import type { StoreConfig } from '@/lib/storefront-types';

export interface OrdersClientProps {
  store: StoreConfig;
}

type OrderStatusValue =
  | 'PENDING'
  | 'PAID'
  | 'PARTIAL_MISMATCH'
  | 'PACKING'
  | 'SHIPPING'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'EXCHANGE_REQUESTED';

interface OrderItemRecord {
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

interface OrderRecord {
  orderId: string;
  orderCode: string;
  status: OrderStatusValue;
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
  items: OrderItemRecord[];
}

interface OrdersApiResponse {
  success?: boolean;
  data?: OrderRecord[];
  error?: { message?: string };
}

type FilterTab = 'ALL' | 'PENDING' | 'PAID' | 'SHIPPING' | 'COMPLETED';

const PROGRESS_STEPS: Array<{ status: OrderStatusValue; label: string }> = [
  { status: 'PENDING', label: 'PENDING' },
  { status: 'PAID', label: 'PAID' },
  { status: 'PACKING', label: 'PACKING' },
  { status: 'SHIPPING', label: 'SHIPPING' },
  { status: 'COMPLETED', label: 'COMPLETED' },
];

function getProgressIndex(status: OrderStatusValue): number {
  const idx = PROGRESS_STEPS.findIndex((s) => s.status === status);
  if (idx >= 0) return idx;
  if (status === 'EXCHANGE_REQUESTED') return 4;
  return -1;
}

function formatDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function formatCountdown(msRemaining: number): string {
  const clamped = Math.max(0, Math.floor(msRemaining / 1000));
  const mm = String(Math.floor(clamped / 60)).padStart(2, '0');
  const ss = String(clamped % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

function getRemainingExchangeDays(completedAt: string | null, windowDays: number): number {
  if (!completedAt) return windowDays;
  const elapsedMs = Date.now() - new Date(completedAt).getTime();
  const elapsedDays = Math.floor(elapsedMs / (24 * 60 * 60 * 1000));
  return Math.max(0, windowDays - elapsedDays);
}

function getStatusBadgeClass(status: OrderStatusValue): string {
  if (status === 'PAID' || status === 'COMPLETED') {
    return 'border-success text-success bg-surface-subtle';
  }
  if (status === 'PENDING') {
    return 'border-warning text-warning bg-surface-subtle';
  }
  if (status === 'CANCELLED' || status === 'PARTIAL_MISMATCH') {
    return 'border-danger text-danger bg-surface-subtle';
  }
  return 'border-accent text-accent bg-surface-subtle';
}

export function OrdersClient({ store }: OrdersClientProps) {
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterTab>('ALL');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Cancel confirmation modal state
  const [cancelOrder, setCancelOrder] = useState<OrderRecord | null>(null);

  // Exchange modal state
  const [exchangeOrder, setExchangeOrder] = useState<OrderRecord | null>(null);
  const [exchangeItemId, setExchangeItemId] = useState('');
  const [exchangeSize, setExchangeSize] = useState('L');
  const [exchangeReason, setExchangeReason] = useState('');
  const [actionMessage, setActionMessage] = useState<{ tone: 'ok' | 'err'; text: string } | null>(
    null,
  );
  const [submittingAction, setSubmittingAction] = useState(false);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setNeedsAuth(false);
    setErrorMessage(null);

    const token =
      typeof window !== 'undefined' ? window.sessionStorage.getItem('kltn_access_token') : null;

    if (!token) {
      setNeedsAuth(true);
      setOrders([]);
      setLoading(false);
      return;
    }

    try {
      const res = await fetch('/api/v1/orders', {
        headers: {
          'X-Tenant-Slug': store.slug,
          Authorization: `Bearer ${token}`,
        },
        cache: 'no-store',
      });

      if (res.status === 401) {
        setNeedsAuth(true);
        setOrders([]);
        return;
      }

      const json = (await res.json().catch(() => ({}))) as OrdersApiResponse;
      if (res.ok && json.success && Array.isArray(json.data)) {
        setOrders(json.data);
      } else {
        setErrorMessage(json.error?.message ?? `Không thể tải đơn hàng (HTTP ${res.status}).`);
      }
    } catch {
      setErrorMessage('Không thể kết nối máy chủ đơn hàng.');
    } finally {
      setLoading(false);
    }
  }, [store.slug]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  useEffect(() => {
    const hasPending = orders.some((o) => o.status === 'PENDING');
    if (!hasPending) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [orders]);

  const filteredOrders = useMemo(() => {
    if (filter === 'ALL') return orders;
    if (filter === 'PAID') {
      return orders.filter((o) => o.status === 'PAID' || o.status === 'PACKING');
    }
    if (filter === 'COMPLETED') {
      return orders.filter(
        (o) => o.status === 'COMPLETED' || o.status === 'EXCHANGE_REQUESTED',
      );
    }
    return orders.filter((o) => o.status === filter);
  }, [orders, filter]);

  async function handleCancelOrder(order: OrderRecord) {
    setSubmittingAction(true);
    setActionMessage(null);
    const token =
      typeof window !== 'undefined' ? window.sessionStorage.getItem('kltn_access_token') : null;

    try {
      const res = await fetch(`/api/v1/orders/${encodeURIComponent(order.orderId)}/cancel`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Tenant-Slug': store.slug,
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ reason: 'Khách hàng chủ động hủy đơn PENDING' }),
      });

      if (res.status === 401) {
        setCancelOrder(null);
        setNeedsAuth(true);
        setActionMessage({
          tone: 'err',
          text: 'Phiên đăng nhập đã hết hạn (15 phút). Vui lòng đăng nhập lại để hủy đơn.',
        });
        return;
      }

      if (res.ok) {
        setActionMessage({ tone: 'ok', text: `Đã hủy đơn #${order.orderCode}.` });
        setCancelOrder(null);
        await loadOrders();
      } else {
        const json = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
        setCancelOrder(null);
        setActionMessage({
          tone: 'err',
          text:
            json.error?.message ??
            `Chưa thể hủy đơn #${order.orderCode} (HTTP ${res.status}).`,
        });
      }
    } catch {
      setCancelOrder(null);
      setActionMessage({ tone: 'err', text: 'Không kết nối được máy chủ hủy đơn.' });
    } finally {
      setSubmittingAction(false);
    }
  }

  async function handleSubmitExchange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!exchangeOrder) return;
    setSubmittingAction(true);
    setActionMessage(null);
    const token =
      typeof window !== 'undefined' ? window.sessionStorage.getItem('kltn_access_token') : null;

    try {
      const res = await fetch(
        `/api/v1/orders/${encodeURIComponent(exchangeOrder.orderId)}/exchange-requests`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Tenant-Slug': store.slug,
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            orderItemId: exchangeItemId,
            requestedSize: exchangeSize,
            reason: exchangeReason.trim(),
          }),
        },
      );

      if (res.ok) {
        setActionMessage({
          tone: 'ok',
          text: `Đã gửi yêu cầu đổi size cho đơn #${exchangeOrder.orderCode}.`,
        });
        setExchangeOrder(null);
        setExchangeReason('');
        await loadOrders();
      } else {
        const json = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
        setActionMessage({
          tone: 'err',
          text:
            json.error?.message ??
            `Chưa thể gửi yêu cầu đổi size (HTTP ${res.status}).`,
        });
      }
    } catch {
      setActionMessage({ tone: 'err', text: 'Không kết nối được máy chủ đổi size.' });
    } finally {
      setSubmittingAction(false);
    }
  }

  const tabs: Array<{ value: FilterTab; label: string; mono?: boolean }> = [
    { value: 'ALL', label: 'Tất cả' },
    { value: 'PENDING', label: 'PENDING', mono: true },
    { value: 'PAID', label: 'PAID', mono: true },
    { value: 'SHIPPING', label: 'SHIPPING', mono: true },
    { value: 'COMPLETED', label: 'COMPLETED', mono: true },
  ];

  return (
    <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-8 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      {/* Page Header & Breadcrumb */}
      <section className="flex flex-col justify-between gap-4 border-b border-border pb-6 md:flex-row md:items-end">
        <div className="flex flex-col gap-2">
          <nav
            aria-label="Đường dẫn"
            className="flex items-center gap-2 font-mono text-xs text-muted-foreground"
          >
            <Link href={`/s/${store.slug}`} className="transition-colors hover:text-foreground">
              Trang chủ
            </Link>
            <span aria-hidden="true">/</span>
            <span className="text-foreground">Đơn hàng của tôi</span>
          </nav>

          <h1 className="font-display text-2xl font-semibold tracking-[-0.015em] text-foreground sm:text-[28px]">
            Đơn hàng của tôi
          </h1>

          <p className="max-w-prose text-sm text-muted-foreground">
            Theo dõi trạng thái thanh toán VietQR, tiến trình giao hàng và gửi yêu cầu đổi size
            trong vòng {store.exchangeWindowDays} ngày kể từ khi nhận hàng.
          </p>
        </div>

        <div className="inline-flex w-fit shrink-0 items-center gap-2 rounded-[6px] border border-border bg-surface-subtle px-3.5 py-2">
          <ShieldCheck className="h-[18px] w-[18px] text-accent" aria-hidden="true" />
          <span className="font-mono text-xs text-foreground">
            {store.name} · {orders.length} đơn hàng
          </span>
        </div>
      </section>

      {/* Action Feedback */}
      {actionMessage ? (
        <div
          role="status"
          className={`rounded-[6px] border px-4 py-3 text-sm ${
            actionMessage.tone === 'ok'
              ? 'border-success/40 bg-surface-subtle text-success'
              : 'border-danger/40 bg-surface-subtle text-danger'
          }`}
        >
          {actionMessage.text}
        </div>
      ) : null}

      {/* Auth Guard */}
      {needsAuth ? (
        <AuthQuotaGuardBanner
          tone="warning"
          title="Vui lòng đăng nhập để xem đơn hàng cá nhân"
          description="Lịch sử đơn hàng được bảo vệ theo tài khoản Customer và cô lập theo từng cửa hàng."
          action={
            <Link href={`/login?next=${encodeURIComponent(`/s/${store.slug}/orders`)}`}>
              <Button variant="primary" size="sm">
                Đăng nhập ngay
              </Button>
            </Link>
          }
        />
      ) : (
        <>
          {/* Filter Tabs */}
          <section
            aria-label="Lọc đơn hàng theo trạng thái"
            className="flex flex-wrap items-center gap-2.5"
          >
            {tabs.map((tab) => {
              const active = filter === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter(tab.value)}
                  className={`inline-flex min-h-11 cursor-pointer items-center justify-center rounded-[6px] border px-5 py-2 text-sm font-medium transition-colors ${
                    tab.mono ? 'font-mono text-xs' : ''
                  } ${
                    active
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-surface text-foreground hover:bg-surface-subtle'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => void loadOrders()}
              className="ml-auto"
            >
              <RefreshCcw className="h-4 w-4" aria-hidden="true" />
              <span>Làm mới</span>
            </Button>
          </section>

          {errorMessage ? (
            <ErrorFallbackState
              code="ORDERS_LOAD_FAILED"
              title="Không thể tải danh sách đơn hàng"
              description={errorMessage}
              action={
                <Button variant="outline" size="sm" onClick={() => void loadOrders()}>
                  Thử lại
                </Button>
              }
            />
          ) : null}

          {loading ? (
            <div className="flex flex-col gap-4">
              {[1, 2].map((key) => (
                <div
                  key={key}
                  className="h-44 animate-pulse rounded-[8px] border border-border bg-surface-subtle"
                />
              ))}
            </div>
          ) : filteredOrders.length === 0 ? (
            <EmptyState
              title="Chưa có đơn hàng nào phù hợp"
              description={
                orders.length === 0
                  ? 'Bạn chưa đặt đơn hàng nào tại cửa hàng này.'
                  : 'Không có đơn hàng nào ở trạng thái đang lọc.'
              }
              action={
                <Link href={`/s/${store.slug}/products`}>
                  <Button variant="primary">
                    <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                    <span>Khám phá sản phẩm</span>
                  </Button>
                </Link>
              }
            />
          ) : (
            <section aria-label="Danh sách đơn hàng" className="flex flex-col gap-6">
              {filteredOrders.map((order) => {
                const progressIdx = getProgressIndex(order.status);
                const remainingMs = new Date(order.expiresAt).getTime() - nowMs;
                const remainingExchangeDays = getRemainingExchangeDays(
                  order.completedAt,
                  store.exchangeWindowDays,
                );
                const canExchange =
                  order.status === 'COMPLETED' && remainingExchangeDays > 0;

                return (
                  <article
                    key={order.orderId}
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
                            <span>
                              PENDING ({formatCountdown(remainingMs)})
                            </span>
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
                              <span
                                className={`h-3 w-3 rounded-full ${
                                  done ? 'bg-success' : 'bg-border'
                                }`}
                              />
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
                          Giao tới: {order.shippingName} · {order.shippingPhone} ·{' '}
                          {order.shippingAddress}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5">
                        {order.status === 'PENDING' ? (
                          <Button
                            type="button"
                            variant="outline"
                            disabled={submittingAction}
                            onClick={() => setCancelOrder(order)}
                          >
                            Hủy đơn
                          </Button>
                        ) : null}

                        {canExchange ? (
                          <Button
                            type="button"
                            variant="primary"
                            onClick={() => {
                              setExchangeOrder(order);
                              setExchangeItemId(order.items[0]?.id ?? '');
                            }}
                          >
                            Yêu cầu đổi size (còn {remainingExchangeDays} ngày)
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  </article>
                );
              })}
            </section>
          )}
        </>
      )}

      {/* Cancel Confirmation Modal */}
      <Modal
        open={Boolean(cancelOrder)}
        onClose={() => !submittingAction && setCancelOrder(null)}
        title={`Xác nhận hủy đơn #${cancelOrder?.orderCode ?? ''}`}
        description="Hành động này không thể hoàn tác. Tồn kho đang giữ và mã giảm giá (nếu có) sẽ được hoàn lại ngay."
      >
        <div className="flex flex-col gap-4">
          {cancelOrder ? (
            <div className="rounded-[6px] border border-border bg-surface-subtle p-3.5 text-sm">
              <p className="font-medium text-foreground">
                Tổng giá trị đơn:{' '}
                <span className="font-mono font-semibold tabular-nums">
                  {formatVnd(cancelOrder.totalVnd)}
                </span>
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {cancelOrder.items.reduce((sum, item) => sum + item.qty, 0)} sản phẩm · Giao tới{' '}
                {cancelOrder.shippingName} ({cancelOrder.shippingPhone})
              </p>
            </div>
          ) : null}

          <div className="flex justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              disabled={submittingAction}
              onClick={() => setCancelOrder(null)}
            >
              Giữ lại đơn
            </Button>
            <Button
              type="button"
              variant="primary"
              disabled={submittingAction || !cancelOrder}
              onClick={() => cancelOrder && void handleCancelOrder(cancelOrder)}
              className="border-danger bg-danger text-primary-foreground hover:opacity-90"
            >
              {submittingAction ? 'Đang hủy...' : 'Xác nhận hủy đơn'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Size Exchange Request Modal (UC-23) */}
      <Modal
        open={Boolean(exchangeOrder)}
        onClose={() => setExchangeOrder(null)}
        title={`Yêu cầu đổi size — Đơn #${exchangeOrder?.orderCode ?? ''}`}
        description={`Áp dụng trong vòng ${store.exchangeWindowDays} ngày kể từ khi nhận hàng (sản phẩm còn nguyên tem mác).`}
      >
        <form onSubmit={handleSubmitExchange} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="ex-item" className="text-xs font-medium text-foreground">
              Sản phẩm cần đổi
            </label>
            <select
              id="ex-item"
              value={exchangeItemId}
              onChange={(e) => setExchangeItemId(e.target.value)}
              className="min-h-11 rounded-[6px] border border-border bg-surface px-3 text-sm text-foreground"
            >
              {(exchangeOrder?.items ?? []).map((item) => (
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
              onChange={(e) => setExchangeSize(e.target.value)}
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
              onChange={(e) => setExchangeReason(e.target.value)}
              placeholder="Ví dụ: Hơi chật vai, muốn đổi lên 1 size"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setExchangeOrder(null)}>
              Hủy
            </Button>
            <Button type="submit" variant="primary" disabled={submittingAction}>
              {submittingAction ? 'Đang gửi...' : 'Gửi yêu cầu'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
