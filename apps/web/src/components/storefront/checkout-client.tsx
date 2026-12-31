'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { ShoppingBag, Timer } from 'lucide-react';
import {
  AuthQuotaGuardBanner,
  Button,
  EmptyState,
  ErrorFallbackState,
} from '@/components/ui';
import {
  clearTenantCart,
  readTenantCart,
  subscribeTenantCart,
} from '@/lib/cart-storage';
import { formatVnd } from '@/lib/format';
import type { LocalCartItem, StoreConfig, StorefrontProductSummary } from '@/lib/storefront-types';
import { CheckoutCartStep } from './checkout-cart-step';
import {
  type CouponApiResponse,
  type CreateOrderApiResponse,
  type CreatedOrderState,
  formatCountdown,
} from './checkout-helpers';
import { CheckoutPaymentPanel } from './checkout-payment-panel';
import { CheckoutShippingStep } from './checkout-shipping-step';

export interface CheckoutClientProps {
  store: StoreConfig;
  catalogProducts?: StorefrontProductSummary[];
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
            <CheckoutCartStep
              tenantSlug={store.slug}
              items={items}
              imageBySlug={imageBySlug}
              locked={Boolean(activeOrder)}
              couponInput={couponInput}
              appliedCoupon={appliedCoupon}
              couponMessage={couponMessage}
              validatingCoupon={validatingCoupon}
              onCouponInputChange={setCouponInput}
              onApplyCoupon={() => void handleApplyCoupon()}
              onClearCoupon={() => {
                setAppliedCoupon(null);
                setCouponMessage(null);
              }}
            />
          ) : null}

          {currentStep === 2 ? (
            <CheckoutShippingStep
              locked={Boolean(activeOrder)}
              shippingName={shippingName}
              shippingPhone={shippingPhone}
              shippingAddress={shippingAddress}
              note={note}
              onNameChange={setShippingName}
              onPhoneChange={setShippingPhone}
              onAddressChange={setShippingAddress}
              onNoteChange={setNote}
              onBackToCart={() => setStep(1)}
              onSubmit={handleCreateOrder}
            />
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

        <CheckoutPaymentPanel
          tenantSlug={store.slug}
          currentStep={currentStep}
          itemCount={items.length}
          subtotalVnd={subtotalVnd}
          discountVnd={discountVnd}
          totalVnd={totalVnd}
          submitting={submitting}
          activeOrder={activeOrder}
          sseStatus={sseStatus}
          copiedField={copiedField}
          onContinueToShipping={() => {
            setSubmitError(null);
            setStep(2);
          }}
          onCopy={(key, value) => void handleCopy(key, value)}
        />
      </div>
    </div>
  );
}
