'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  RefreshCcw,
  ShieldCheck,
  ShoppingBag,
} from 'lucide-react';
import {
  AuthQuotaGuardBanner,
  Button,
  EmptyState,
  ErrorFallbackState,
} from '@/components/ui';
import type { StoreConfig } from '@/lib/storefront-types';
import { OrderCard } from './order-card';
import {
  type FilterTab,
  type OrderRecord,
  type OrdersApiResponse,
} from './orders-helpers';
import { OrderCancelModal, OrderExchangeModal } from './orders-modals';

export interface OrdersClientProps {
  store: StoreConfig;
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
              {filteredOrders.map((order) => (
                <OrderCard
                  key={order.orderId}
                  order={order}
                  nowMs={nowMs}
                  exchangeWindowDays={store.exchangeWindowDays}
                  submittingAction={submittingAction}
                  onRequestCancel={setCancelOrder}
                  onRequestExchange={(target) => {
                    setExchangeOrder(target);
                    setExchangeItemId(target.items[0]?.id ?? '');
                  }}
                />
              ))}
            </section>
          )}
        </>
      )}

      <OrderCancelModal
        order={cancelOrder}
        submitting={submittingAction}
        onClose={() => setCancelOrder(null)}
        onConfirm={(order) => void handleCancelOrder(order)}
      />

      <OrderExchangeModal
        order={exchangeOrder}
        exchangeWindowDays={store.exchangeWindowDays}
        exchangeItemId={exchangeItemId}
        exchangeSize={exchangeSize}
        exchangeReason={exchangeReason}
        submitting={submittingAction}
        onClose={() => setExchangeOrder(null)}
        onItemChange={setExchangeItemId}
        onSizeChange={setExchangeSize}
        onReasonChange={setExchangeReason}
        onSubmit={handleSubmitExchange}
      />
    </div>
  );
}
