'use client';

import Link from 'next/link';
import { ShoppingBag, Sparkles } from 'lucide-react';
import { ProductArtwork } from '@/components/storefront/product-artwork';
import { formatVnd } from '@/lib/format';
import type { StorefrontProductSummary } from '@/lib/storefront-types';

export interface ArSizeEstimatorSidebarProps {
  activeProduct: StorefrontProductSummary | null;
  activeColorHex: string;
  selectedColorName: string;
  heightInput: string;
  onHeightChange: (value: string) => void;
  suggestedSize: string;
  vtonHref: string;
  onAddSuggestedToCart: () => void;
}

export function ArSizeEstimatorSidebar({
  activeProduct,
  activeColorHex,
  selectedColorName,
  heightInput,
  onHeightChange,
  suggestedSize,
  vtonHref,
  onAddSuggestedToCart,
}: ArSizeEstimatorSidebarProps) {
  return (
    <aside className="flex flex-col justify-between gap-6 rounded-lg border border-border bg-surface-subtle p-6 lg:col-span-4">
      <div className="flex flex-col gap-5">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <h2 className="font-heading text-lg font-semibold text-foreground">ƯỚC LƯỢNG SIZE</h2>
          <span className="font-mono text-[11px] text-muted-foreground">Pose Ratio</span>
        </div>

        {activeProduct && (
          <div className="flex items-center gap-3 rounded-md border border-border bg-surface p-3">
            <div className="relative h-14 w-12 shrink-0 overflow-hidden rounded-sm border border-border bg-surface-subtle">
              <ProductArtwork
                name={activeProduct.name}
                garmentCategory={activeProduct.garmentCategory}
                imageSrc={activeProduct.primaryImage}
                colorHex={activeColorHex}
              />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-foreground">{activeProduct.name}</p>
              <p className="font-mono text-xs text-muted-foreground">
                {formatVnd(activeProduct.minPriceVnd)} · {selectedColorName}
              </p>
            </div>
          </div>
        )}

        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-foreground">Chiều cao (cm)</span>
          <input
            type="number"
            min={140}
            max={200}
            value={heightInput}
            onChange={(e) => onHeightChange(e.target.value)}
            className="min-h-[44px] w-full rounded-md border border-border bg-surface px-3.5 py-2 font-mono text-sm tabular-nums text-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </label>

        <div className="flex flex-col items-center gap-1 rounded-md border border-accent bg-surface p-4 text-center">
          <span className="font-heading text-lg font-semibold text-accent">
            Gợi ý: SIZE {suggestedSize}
          </span>
          <span className="font-mono text-xs text-muted-foreground">
            (Tham khảo ±1 size theo chiều cao)
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <Link
          href={vtonHref}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-accent px-5 py-3 text-center text-sm font-medium text-accent-foreground transition-opacity hover:opacity-90"
        >
          <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Chụp &amp; Chạy AI VTON nét cao</span>
        </Link>

        <button
          type="button"
          disabled={!activeProduct}
          onClick={onAddSuggestedToCart}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-primary px-5 py-3 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          <ShoppingBag className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Thêm Size {suggestedSize} → Giỏ</span>
        </button>
      </div>
    </aside>
  );
}
