'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  Check,
  CheckCircle2,
  Copy,
  Minus,
  Plus,
  QrCode,
  ShieldCheck,
  ShoppingBag,
  Tag,
  Timer,
  Trash2,
} from 'lucide-react';
import {
  AuthQuotaGuardBanner,
  Button,
  EmptyState,
  ErrorFallbackState,
} from '@/components/ui';
import { Input } from '@/components/ui/input';
import {
  clearTenantCart,
  readTenantCart,
  removeFromTenantCart,
  subscribeTenantCart,
  updateTenantCartQty,
} from '@/lib/cart-storage';
import { formatVnd } from '@/lib/format';
import type { LocalCartItem, StoreConfig, StorefrontProductSummary } from '@/lib/storefront-types';
import { ProductArtwork } from './product-artwork';

export interface CheckoutClientProps {
  store: StoreConfig;
  catalogProducts?: StorefrontProductSummary[];
}

interface CreatedOrderState {
  orderId: string;
  orderCode: string;
  status: 'PENDING' | 'PAID' | 'PARTIAL_MISMATCH' | 'CANCELLED';
  paymentRef: string;
  totalVnd: number;
  expiresAt: string;
  vietqrSvgUrl: string | null;
  bankCode?: string;
  bankAccountNo?: string;
  bankAccountName?: string;
}

interface CouponApiResponse {
  success?: boolean;
  data?: {
    code?: string;
    discountVnd?: number;
    description?: string;
  };
  error?: { message?: string };
}

interface CreateOrderApiResponse {
  success?: boolean;
  data?: {
    id?: string;
    orderId?: string;
    orderCode?: string;
    paymentRef?: string;
    totalVnd?: number;
    expiresAt?: string;
    vietqrSvgUrl?: string;
    bankCode?: string;
    bankAccountNo?: string;
    bankAccountName?: string;
  };
  error?: { code?: string; message?: string };
}

function formatCountdown(msRemaining: number): string {
  const clamped = Math.max(0, Math.floor(msRemaining / 1000));
  const mm = String(Math.floor(clamped / 60)).padStart(2, '0');
  const ss = String(clamped % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function CheckoutClient({ store, catalogProducts = [] }: CheckoutClientProps) {
  const imageBySlug = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of catalogProducts) {
      if (p.primaryImage) {
        map.set(p.slug, p.primaryImage);
      }
    }
    return map;
  }, [catalogProducts]);
  const [items, setItems] = useState<LocalCartItem[]>([]);
  const [hydrated, setHydrated] = useState(false);

  // Coupon state
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discountVnd: number } | null>(
    null,
  );
  const [couponMessage, setCouponMessage] = useState<{ tone: 'ok' | 'err'; text: string } | null>(
    null,
  );
  const [validatingCoupon, setValidatingCoupon] = useState(false);

  // Shipping form
  const [shippingName, setShippingName] = useState('');
  const [shippingPhone, setShippingPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [note, setNote] = useState('');

  // Order & VietQR SSE state
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [needsAuth, setNeedsAuth] = useState(false);
  const [activeOrder, setActiveOrder] = useState<CreatedOrderState | null>(null);
  const [sseStatus, setSseStatus] = useState<
    'idle' | 'listening' | 'paid' | 'partial_mismatch' | 'expired'
  >('idle');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const eventSourceRef = useRef<EventSource | null>(null);

  useEffect(() => {
    const sync = () => {
      setItems(readTenantCart(store.slug));
      setHydrated(true);
    };
    sync();
    return subscribeTenantCart(store.slug, sync);
  }, [store.slug]);

  useEffect(() => {
    if (!activeOrder || activeOrder.status !== 'PENDING') return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [activeOrder]);

  useEffect(() => {
    if (!activeOrder || activeOrder.status !== 'PENDING') return;

    const url = `/api/v1/payments/${encodeURIComponent(activeOrder.orderId)}/events`;
    const es = new EventSource(url);
    eventSourceRef.current = es;
    setSseStatus('listening');

    es.addEventListener('paid', () => {
      setActiveOrder((prev) => (prev ? { ...prev, status: 'PAID' } : prev));
      setSseStatus('paid');
      clearTenantCart(store.slug);
      es.close();
    });

    es.addEventListener('partial_mismatch', () => {
      setActiveOrder((prev) => (prev ? { ...prev, status: 'PARTIAL_MISMATCH' } : prev));
      setSseStatus('partial_mismatch');
    });

    es.addEventListener('expired', () => {
      setActiveOrder((prev) => (prev ? { ...prev, status: 'CANCELLED' } : prev));
      setSseStatus('expired');
      es.close();
    });

    return () => {
      es.close();
    };
  }, [activeOrder, store.slug]);

  const subtotalVnd = useMemo(
    () => items.reduce((sum, item) => sum + item.priceVnd * item.qty, 0),
    [items],
  );

  const discountVnd = appliedCoupon ? Math.min(subtotalVnd, appliedCoupon.discountVnd) : 0;
  const totalVnd = Math.max(0, subtotalVnd - discountVnd);

  const remainingMs = activeOrder
    ? new Date(activeOrder.expiresAt).getTime() - nowMs
    : 0;

  async function handleApplyCoupon() {
    const code = couponInput.trim().toUpperCase();
    if (!code) return;
    setValidatingCoupon(true);
    setCouponMessage(null);

    try {
      const res = await fetch('/api/v1/coupons/validate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Tenant-Slug': store.slug,
        },
        body: JSON.stringify({ code, subtotalVnd }),
      });

      const json = (await res.json().catch(() => ({}))) as CouponApiResponse;
      if (res.ok && json.success && typeof json.data?.discountVnd === 'number') {
        setAppliedCoupon({ code: json.data.code ?? code, discountVnd: json.data.discountVnd });
        setCouponMessage({
          tone: 'ok',
          text: `Đã áp dụng mã ${json.data.code ?? code} (−${formatVnd(json.data.discountVnd)}).`,
        });
      } else {
        setAppliedCoupon(null);
        setCouponMessage({
          tone: 'err',
          text:
            json.error?.message ??
            'Chưa thể xác thực mã giảm giá (vui lòng đăng nhập hoặc kiểm tra điều kiện đơn).',
        });
      }
    } catch {
      setAppliedCoupon(null);
      setCouponMessage({
        tone: 'err',
        text: 'Không kết nối được máy chủ kiểm tra mã giảm giá.',
      });
    } finally {
      setValidatingCoupon(false);
    }
  }

  async function handleCreateOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (items.length === 0 || submitting) return;

    if (!shippingName.trim() || !shippingPhone.trim() || !shippingAddress.trim()) {
      setSubmitError('Vui lòng nhập đầy đủ họ tên, số điện thoại và địa chỉ giao hàng.');
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    setNeedsAuth(false);

    try {
      const accessToken =
        typeof window !== 'undefined' ? window.sessionStorage.getItem('kltn_access_token') : null;
      const res = await fetch('/api/v1/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Tenant-Slug': store.slug,
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        body: JSON.stringify({
          items: items.map((item) => ({ variantId: item.variantId, qty: item.qty })),
          couponCode: appliedCoupon?.code ?? null,
          shippingName: shippingName.trim(),
          shippingPhone: shippingPhone.trim(),
          shippingAddress: shippingAddress.trim(),
          note: note.trim() || null,
        }),
      });

      if (res.status === 401) {
        setNeedsAuth(true);
        return;
      }

      const json = (await res.json().catch(() => ({}))) as CreateOrderApiResponse;
      if (res.ok && json.success && json.data) {
        const orderId = json.data.orderId ?? json.data.id ?? '';
        const paymentRef = json.data.paymentRef ?? json.data.orderCode ?? orderId;
        setActiveOrder({
          orderId,
          orderCode: json.data.orderCode ?? paymentRef,
          status: 'PENDING',
          paymentRef,
          totalVnd: json.data.totalVnd ?? totalVnd,
          expiresAt: json.data.expiresAt ?? new Date(Date.now() + 15 * 60 * 1000).toISOString(),
          vietqrSvgUrl: json.data.vietqrSvgUrl ?? null,
          bankCode: json.data.bankCode,
          bankAccountNo: json.data.bankAccountNo,
          bankAccountName: json.data.bankAccountName,
        });
        setStep(3);
      } else {
        setSubmitError(
          json.error?.message ??
            `Không thể tạo đơn hàng (HTTP ${res.status}). Vui lòng kiểm tra đăng nhập hoặc tồn kho.`,
        );
      }
    } catch {
      setSubmitError('Không kết nối được máy chủ tạo đơn hàng. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCopy(label: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(label);
      setTimeout(() => setCopiedField(null), 1600);
    } catch {
      // Clipboard API unavailable
    }
  }

  const currentStep: 1 | 2 | 3 = activeOrder ? 3 : step;

  if (hydrated && items.length === 0 && !activeOrder) {
    return (
      <div className="mx-auto max-w-[1280px] px-4 py-14 sm:px-6 lg:px-8">
        <EmptyState
          title="Giỏ hàng của bạn đang trống"
          description="Hãy chọn sản phẩm yêu thích hoặc mở AI Stylist để được gợi ý set đồ còn hàng."
          action={
            <Link href={`/s/${store.slug}/products`}>
              <Button variant="primary">
                <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                <span>Khám phá sản phẩm</span>
              </Button>
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
      {/* 3-Step Checkout Progress Bar & Inventory Hold Timer */}
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-6 md:flex-row md:items-center">
        <div className="flex flex-wrap items-center gap-3 text-sm sm:gap-4">
          {[
            { step: 1 as const, label: 'Giỏ hàng' },
            { step: 2 as const, label: 'Thông tin giao hàng' },
            { step: 3 as const, label: 'Thanh toán VietQR' },
          ].map((entry, idx) => {
            const isActive = currentStep === entry.step;
            const isDone = currentStep > entry.step;
            const canClick =
              !activeOrder && (entry.step === 1 || (entry.step === 2 && items.length > 0));
            return (
              <div key={entry.step} className="flex items-center gap-2 sm:gap-3">
                {idx > 0 ? <span className="hidden h-px w-6 bg-border sm:inline-block" /> : null}
                <button
                  type="button"
                  disabled={!canClick}
                  onClick={() => {
                    if (canClick) {
                      setSubmitError(null);
                      setStep(entry.step);
                    }
                  }}
                  className={`flex items-center gap-2 font-semibold transition-opacity ${
                    canClick ? 'cursor-pointer hover:opacity-80' : 'cursor-default'
                  } ${
                    isActive ? 'text-accent' : isDone ? 'text-foreground' : 'text-muted-foreground'
                  }`}
                >
                  <span
                    className={`inline-flex h-6 w-6 items-center justify-center rounded-full font-mono text-xs ${
                      isActive
                        ? 'bg-accent text-accent-foreground'
                        : isDone
                          ? 'bg-primary text-primary-foreground'
                          : 'border border-border bg-surface-subtle text-muted-foreground'
                    }`}
                  >
                    {entry.step}
                  </span>
                  <span>{entry.label}</span>
                </button>
              </div>
            );
          })}
        </div>

        {activeOrder && activeOrder.status === 'PENDING' ? (
          <div className="inline-flex w-fit items-center gap-2 rounded-[6px] border border-border bg-surface-subtle px-3.5 py-2 text-[13px]">
            <Timer className="h-[18px] w-[18px] text-warning" aria-hidden="true" />
            <span className="text-foreground">Giữ tồn kho tự động còn</span>
            <span className="font-mono text-sm font-semibold tabular-nums text-warning">
              {formatCountdown(remainingMs)}
            </span>
          </div>
        ) : (
          <div className="inline-flex w-fit items-center gap-2 rounded-[6px] border border-border bg-surface-subtle px-3.5 py-2 text-xs text-muted-foreground">
            <Timer className="h-4 w-4 text-accent" aria-hidden="true" />
            <span>Tồn kho được giữ TTL 15 phút ngay khi tạo đơn</span>
          </div>
        )}
      </div>

      {/* Customer Auth Guard when POST /orders returns 401 */}
      {needsAuth ? (
        <AuthQuotaGuardBanner
          tone="warning"
          title="Cần đăng nhập tài khoản Customer để đặt hàng"
          description="Giỏ hàng hiện tại của bạn vẫn được giữ nguyên trong trình duyệt và sẽ gộp sau khi đăng nhập."
          action={
            <Link href={`/login?next=${encodeURIComponent(`/s/${store.slug}/checkout`)}`}>
              <Button variant="primary" size="sm">
                Đăng nhập ngay
              </Button>
            </Link>
          }
        />
      ) : null}

      {submitError ? (
        <ErrorFallbackState
          code="ORDER_CREATE_FAILED"
          title="Chưa thể tạo đơn hàng"
          description={submitError}
        />
      ) : null}

      {/* Main 12-Col Layout */}
      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-10">
        {/* Left Column: Real 3-Step Content */}
        <section className="flex flex-col gap-6 lg:col-span-7">
          {currentStep === 1 ? (
            <>
              {/* Step 1: Cart Items */}
              <div className="divide-y divide-border overflow-hidden rounded-[8px] border border-border bg-surface">
            <div className="flex items-center justify-between bg-surface-subtle px-5 py-3.5">
              <h1 className="font-display text-lg font-semibold text-foreground">
                Sản phẩm trong giỏ ({items.reduce((s, i) => s + i.qty, 0)})
              </h1>
              <span className="font-mono text-xs text-muted-foreground">Đồng bộ tồn kho</span>
            </div>

            {items.map((item) => {
              const thumbSrc = item.thumbnailUrl ?? imageBySlug.get(item.productSlug) ?? null;
              return (
              <div key={item.variantId} className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-5">
                <div className="flex min-w-0 flex-1 items-center gap-4">
                  <Link
                    href={`/s/${store.slug}/products/${item.productSlug}`}
                    className="relative h-24 w-20 shrink-0 overflow-hidden rounded-[4px] border border-border bg-surface-subtle"
                  >
                    <ProductArtwork name={item.productName} imageSrc={thumbSrc} />
                  </Link>

                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <Link
                      href={`/s/${store.slug}/products/${item.productSlug}`}
                      className="text-sm font-semibold text-foreground hover:text-primary"
                    >
                      {item.productName}
                    </Link>
                    <p className="font-mono text-xs text-muted-foreground">
                      SKU: {item.sku} · Màu {item.colorName} · Size {item.size}
                    </p>
                    <span className="font-mono text-xs text-success">
                      Tối đa {item.maxQty} sản phẩm khả dụng
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4 sm:justify-end">
                  <div className="inline-flex items-center rounded-[6px] border border-border bg-surface">
                    <button
                      type="button"
                      disabled={Boolean(activeOrder)}
                      onClick={() => updateTenantCartQty(store.slug, item.variantId, item.qty - 1)}
                      aria-label={`Giảm số lượng ${item.productName}`}
                      className="inline-flex h-9 w-9 cursor-pointer items-center justify-center text-foreground hover:bg-surface-subtle disabled:opacity-50"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-8 text-center font-mono text-[13px] tabular-nums">
                      {item.qty}
                    </span>
                    <button
                      type="button"
                      disabled={Boolean(activeOrder) || item.qty >= item.maxQty}
                      onClick={() => updateTenantCartQty(store.slug, item.variantId, item.qty + 1)}
                      aria-label={`Tăng số lượng ${item.productName}`}
                      className="inline-flex h-9 w-9 cursor-pointer items-center justify-center text-foreground hover:bg-surface-subtle disabled:opacity-50"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <p className="w-24 text-right font-mono text-sm font-semibold tabular-nums text-foreground">
                    {formatVnd(item.priceVnd * item.qty)}
                  </p>

                  <button
                    type="button"
                    disabled={Boolean(activeOrder)}
                    onClick={() => removeFromTenantCart(store.slug, item.variantId)}
                    aria-label={`Xóa ${item.productName}`}
                    className="cursor-pointer rounded-[4px] p-1.5 text-muted-foreground transition-colors hover:bg-surface-subtle hover:text-danger disabled:opacity-40"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
              );
            })}
          </div>

          {/* Coupon Card (max 1 voucher) */}
          <div className="flex flex-col gap-3 rounded-[8px] border border-border bg-surface p-5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="coupon-input"
                className="flex items-center gap-2 text-sm font-semibold text-foreground"
              >
                <Tag className="h-4 w-4 text-accent" aria-hidden="true" />
                <span>Mã giảm giá (tối đa 01 voucher / đơn)</span>
              </label>
              {appliedCoupon ? (
                <button
                  type="button"
                  onClick={() => {
                    setAppliedCoupon(null);
                    setCouponMessage(null);
                  }}
                  className="cursor-pointer text-xs text-muted-foreground underline underline-offset-4 hover:text-danger"
                >
                  Gỡ mã
                </button>
              ) : null}
            </div>

            <div className="flex gap-2">
              <Input
                id="coupon-input"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                placeholder="Nhập mã (vd: LINEN10)"
                disabled={Boolean(activeOrder)}
                className="font-mono uppercase"
              />
              <Button
                type="button"
                variant="outline"
                disabled={validatingCoupon || !couponInput.trim() || Boolean(activeOrder)}
                onClick={() => void handleApplyCoupon()}
                className="shrink-0"
              >
                {validatingCoupon ? 'Đang kiểm...' : 'Áp dụng'}
              </Button>
            </div>

            {couponMessage ? (
              <p
                className={`text-xs ${
                  couponMessage.tone === 'ok' ? 'text-success' : 'text-danger'
                }`}
              >
                {couponMessage.text}
              </p>
            ) : null}
          </div>
            </>
          ) : null}

          {currentStep === 2 ? (
            <form
              id="checkout-form"
              onSubmit={handleCreateOrder}
              className="flex flex-col gap-4 rounded-[8px] border border-border bg-surface p-5"
            >
              <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
                <h2 className="font-display text-base font-semibold text-foreground">
                  Thông tin người nhận hàng
                </h2>
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="cursor-pointer text-xs font-medium text-muted-foreground underline underline-offset-4 hover:text-foreground"
                >
                  ← Quay lại giỏ hàng
                </button>
              </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="shipping-name" className="text-xs font-medium text-foreground">
                  Họ và tên *
                </label>
                <Input
                  id="shipping-name"
                  required
                  disabled={Boolean(activeOrder)}
                  value={shippingName}
                  onChange={(e) => setShippingName(e.target.value)}
                  placeholder="Nguyễn Văn A"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="shipping-phone" className="text-xs font-medium text-foreground">
                  Số điện thoại *
                </label>
                <Input
                  id="shipping-phone"
                  required
                  disabled={Boolean(activeOrder)}
                  value={shippingPhone}
                  onChange={(e) => setShippingPhone(e.target.value)}
                  placeholder="0912000001"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="shipping-address" className="text-xs font-medium text-foreground">
                Địa chỉ giao hàng *
              </label>
              <Input
                id="shipping-address"
                required
                disabled={Boolean(activeOrder)}
                value={shippingAddress}
                onChange={(e) => setShippingAddress(e.target.value)}
                placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành phố"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="order-note" className="text-xs font-medium text-foreground">
                Ghi chú giao hàng (tùy chọn)
              </label>
              <Input
                id="order-note"
                disabled={Boolean(activeOrder)}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Ví dụ: Giao giờ hành chính"
              />
            </div>
          </form>
          ) : null}

          {currentStep === 3 && activeOrder ? (
            <div className="flex flex-col gap-4 rounded-[8px] border border-border bg-surface p-5 text-sm">
              <h2 className="font-display text-base font-semibold text-foreground">
                Tóm tắt đơn hàng #{activeOrder.orderCode}
              </h2>
              <div className="divide-y divide-border">
                {items.map((item) => (
                  <div key={item.variantId} className="flex items-center justify-between py-2.5">
                    <div>
                      <p className="font-medium text-foreground">
                        {item.productName} × {item.qty}
                      </p>
                      <p className="font-mono text-xs text-muted-foreground">
                        {item.colorName} · Size {item.size}
                      </p>
                    </div>
                    <span className="font-mono tabular-nums text-foreground">
                      {formatVnd(item.priceVnd * item.qty)}
                    </span>
                  </div>
                ))}
              </div>
              <p className="border-t border-border pt-3 text-xs text-muted-foreground">
                Giao tới: <span className="font-medium text-foreground">{shippingName}</span> ·{' '}
                {shippingPhone} · {shippingAddress}
              </p>
            </div>
          ) : null}
        </section>

        {/* Right Column: Sticky Order Summary & VietQR SSE Panel */}
        <aside className="lg:sticky lg:top-24 lg:col-span-5">
          <div className="flex flex-col gap-5 rounded-[8px] border border-border bg-surface-subtle p-5 sm:p-6">
            <div className="flex flex-col gap-2 border-b border-border pb-4 text-sm">
              <div className="flex items-center justify-between text-muted-foreground">
                <span>Tạm tính</span>
                <span className="font-mono tabular-nums text-foreground">
                  {formatVnd(subtotalVnd)}
                </span>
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
                    Kiểm tra lại sản phẩm, số lượng và mã giảm giá trước khi chuyển sang bước nhập
                    thông tin giao hàng.
                  </p>

                  <Button
                    type="button"
                    variant="primary"
                    size="lg"
                    disabled={items.length === 0}
                    onClick={() => {
                      setSubmitError(null);
                      setStep(2);
                    }}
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
                      Dùng VietQR Quicklink SVG-first (Napas 24/7) &amp; webhook SePay xác nhận tự
                      động qua SSE.
                    </p>
                  </div>

                  <Button
                    type="submit"
                    form="checkout-form"
                    variant="primary"
                    size="lg"
                    disabled={submitting || items.length === 0}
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
                <Link href={`/s/${store.slug}/orders`} className="w-full">
                  <Button variant="primary" className="w-full">
                    Xem đơn hàng của tôi
                  </Button>
                </Link>
              </div>
            ) : (
              <>
                {/* VietQR SVG Display (SVG-first per AGENTS.md, zero api.vietqr.io/v2/generate) */}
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

                {/* Bank Details with Copy Buttons */}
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
                          className={`${row.mono ? 'font-mono tabular-nums font-semibold' : 'font-medium'} text-foreground`}
                        >
                          {row.value}
                        </span>
                        {row.value !== '—' ? (
                          <button
                            type="button"
                            aria-label={`Sao chép ${row.label}`}
                            onClick={() => void handleCopy(row.key, row.copyValue ?? row.value)}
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

                {/* Live SSE Status */}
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

                <Link href={`/s/${store.slug}/orders`} className="w-full">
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
      </div>
    </div>
  );
}
