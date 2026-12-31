'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Box, Check } from 'lucide-react';
import { ProductArtwork } from '@/components/storefront/product-artwork';
import { addToTenantCart } from '@/lib/cart-storage';
import { formatVnd } from '@/lib/format';
import type { RecommendedItem } from './stylist-types';

export interface StylistRecommendationCardProps {
  tenantSlug: string;
  item: RecommendedItem;
  onNavigate?: () => void;
}

export function StylistRecommendationCard({
  tenantSlug,
  item,
  onNavigate,
}: StylistRecommendationCardProps) {
  const [selectedColor, setSelectedColor] = useState(item.colors[0]?.name ?? 'Mặc định');
  const [selectedSize, setSelectedSize] = useState(
    item.recommendedSize ?? item.sizes[0] ?? 'Freesize',
  );
  const [added, setAdded] = useState(false);

  const canTryOn = item.supportsTryon;
  const showAr = canTryOn && item.arReady;
  const inStock = item.availableQty > 0;

  function handleConfirmAdd() {
    if (!inStock) return;
    addToTenantCart(tenantSlug, {
      variantId: `${item.productId}:${selectedColor}:${selectedSize}`,
      productId: item.productId,
      productSlug: item.slug,
      productName: item.name,
      sku: item.slug.toUpperCase(),
      colorName: selectedColor,
      colorHex: item.colors.find((c) => c.name === selectedColor)?.hex ?? null,
      size: selectedSize,
      priceVnd: item.priceVnd,
      qty: 1,
      maxQty: item.availableQty,
      thumbnailUrl: item.thumbnailUrl,
    });
    setAdded(true);
    setTimeout(() => setAdded(false), 2000);
  }

  return (
    <article className="flex flex-col gap-3 rounded-[8px] border border-border bg-surface p-3.5">
      <div className="flex items-start gap-3">
        <Link
          href={`/s/${tenantSlug}/products/${item.slug}`}
          onClick={onNavigate}
          className="relative h-20 w-16 shrink-0 overflow-hidden rounded-[4px] border border-border bg-surface-subtle"
        >
          <ProductArtwork name={item.name} imageSrc={item.thumbnailUrl} />
        </Link>

        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex items-center justify-between gap-2">
            {showAr ? (
              <span className="inline-flex items-center rounded-[4px] bg-accent px-1.5 py-0.5 font-mono text-[10px] font-medium text-accent-foreground">
                AR
              </span>
            ) : (
              <span />
            )}
            <span
              className={`font-mono text-[11px] tabular-nums ${
                inStock ? 'text-success' : 'text-danger'
              }`}
            >
              {inStock ? `Còn ${item.availableQty} sp` : 'Hết hàng'}
            </span>
          </div>

          <Link
            href={`/s/${tenantSlug}/products/${item.slug}`}
            onClick={onNavigate}
            className="line-clamp-2 text-sm font-medium leading-snug text-foreground transition-colors hover:text-primary"
          >
            {item.name}
          </Link>
          <p className="font-mono text-[13px] font-semibold tabular-nums text-foreground">
            {formatVnd(item.priceVnd)}
          </p>
        </div>
      </div>

      {/* Color & Size Selectors */}
      <div className="grid grid-cols-2 gap-2">
        <select
          aria-label={`Chọn màu cho ${item.name}`}
          value={selectedColor}
          onChange={(e) => setSelectedColor(e.target.value)}
          className="h-9 rounded-[6px] border border-border bg-surface-subtle px-2.5 text-xs text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary"
        >
          {item.colors.length > 0 ? (
            item.colors.map((c) => (
              <option key={c.name} value={c.name}>
                {c.name}
              </option>
            ))
          ) : (
            <option value="Mặc định">Mặc định</option>
          )}
        </select>

        <select
          aria-label={`Chọn size cho ${item.name}`}
          value={selectedSize}
          onChange={(e) => setSelectedSize(e.target.value)}
          className="h-9 rounded-[6px] border border-border bg-surface-subtle px-2.5 font-mono text-xs text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary"
        >
          {item.sizes.map((s) => (
            <option key={s} value={s}>
              {s === 'Freesize' ? 'Free size' : `Size ${s}`}
            </option>
          ))}
        </select>
      </div>

      {/* Explicit user confirmation before adding to cart (BR-AI-03) */}
      <div className="flex items-center gap-2">
        {showAr ? (
          <Link
            href={`/s/${tenantSlug}/tryon/ar?product=${encodeURIComponent(item.slug)}`}
            onClick={onNavigate}
            className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1 rounded-[6px] border border-accent bg-surface px-2.5 text-xs font-medium text-accent transition-colors hover:bg-surface-subtle"
          >
            <Box className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Thử AR</span>
          </Link>
        ) : null}

        <button
          type="button"
          disabled={!inStock}
          onClick={handleConfirmAdd}
          className="inline-flex min-h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-[6px] border border-primary bg-surface px-3 py-1.5 text-[13px] font-medium text-primary transition-colors hover:bg-primary hover:text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50"
        >
          {added ? (
            <>
              <Check className="h-4 w-4" aria-hidden="true" />
              <span>Đã thêm vào giỏ</span>
            </>
          ) : (
            <span>Xác nhận thêm vào giỏ</span>
          )}
        </button>
      </div>
    </article>
  );
}
