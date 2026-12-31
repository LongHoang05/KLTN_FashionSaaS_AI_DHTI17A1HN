'use client';

import Link from 'next/link';
import { Minus, Plus, Tag, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui';
import { Input } from '@/components/ui/input';
import { removeFromTenantCart, updateTenantCartQty } from '@/lib/cart-storage';
import { formatVnd } from '@/lib/format';
import type { LocalCartItem } from '@/lib/storefront-types';
import { ProductArtwork } from './product-artwork';

export interface CheckoutCartStepProps {
  tenantSlug: string;
  items: LocalCartItem[];
  imageBySlug: Map<string, string>;
  locked: boolean;
  couponInput: string;
  appliedCoupon: { code: string; discountVnd: number; description?: string } | null;
  couponMessage: { tone: 'ok' | 'err'; text: string } | null;
  validatingCoupon: boolean;
  onCouponInputChange: (value: string) => void;
  onApplyCoupon: () => void;
  onClearCoupon: () => void;
}

export function CheckoutCartStep({
  tenantSlug,
  items,
  imageBySlug,
  locked,
  couponInput,
  appliedCoupon,
  couponMessage,
  validatingCoupon,
  onCouponInputChange,
  onApplyCoupon,
  onClearCoupon,
}: CheckoutCartStepProps) {
  return (
    <>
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
            <div
              key={item.variantId}
              className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-5"
            >
              <div className="flex min-w-0 flex-1 items-center gap-4">
                <Link
                  href={`/s/${tenantSlug}/products/${item.productSlug}`}
                  className="relative h-24 w-20 shrink-0 overflow-hidden rounded-[4px] border border-border bg-surface-subtle"
                >
                  <ProductArtwork name={item.productName} imageSrc={thumbSrc} />
                </Link>

                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <Link
                    href={`/s/${tenantSlug}/products/${item.productSlug}`}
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
                    disabled={locked}
                    onClick={() => updateTenantCartQty(tenantSlug, item.variantId, item.qty - 1)}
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
                    disabled={locked || item.qty >= item.maxQty}
                    onClick={() => updateTenantCartQty(tenantSlug, item.variantId, item.qty + 1)}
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
                  disabled={locked}
                  onClick={() => removeFromTenantCart(tenantSlug, item.variantId)}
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
              onClick={onClearCoupon}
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
            onChange={(e) => onCouponInputChange(e.target.value.toUpperCase())}
            placeholder="Nhập mã (vd: LINEN10)"
            disabled={locked}
            className="font-mono uppercase"
          />
          <Button
            type="button"
            variant="outline"
            disabled={validatingCoupon || !couponInput.trim() || locked}
            onClick={onApplyCoupon}
            className="shrink-0"
          >
            {validatingCoupon ? 'Đang kiểm...' : 'Áp dụng'}
          </Button>
        </div>

        {couponMessage ? (
          <p className={`text-xs ${couponMessage.tone === 'ok' ? 'text-success' : 'text-danger'}`}>
            {couponMessage.text}
          </p>
        ) : null}
      </div>
    </>
  );
}
