'use client';

import { ProductArtwork } from '@/components/storefront/product-artwork';
import { formatVnd } from '@/lib/format';
import type { StorefrontProductSummary } from '@/lib/storefront-types';

export interface VtonGarmentSelectorProps {
  activeProduct: StorefrontProductSummary | null;
  activeSku: string;
  activePrice: number;
  activeColorHex: string;
  colorOptions: Array<{ name: string; hex: string | null }>;
  sizeOptions: string[];
  selectedColorName: string;
  selectedSize: string;
  tryonProducts: StorefrontProductSummary[];
  onSelectColor: (colorName: string) => void;
  onSelectSize: (size: string) => void;
  onSelectProduct: (slug: string) => void;
}

export function VtonGarmentSelector({
  activeProduct,
  activeSku,
  activePrice,
  activeColorHex,
  colorOptions,
  sizeOptions,
  selectedColorName,
  selectedSize,
  tryonProducts,
  onSelectColor,
  onSelectSize,
  onSelectProduct,
}: VtonGarmentSelectorProps) {
  if (!activeProduct) {
    return (
      <div className="rounded-lg border border-border bg-surface p-4">
        <p className="text-sm text-muted-foreground">
          Chưa có sản phẩm hỗ trợ thử đồ AI trong cửa hàng này.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4">
      <div className="flex items-center gap-4">
        <div className="relative h-20 w-16 shrink-0 overflow-hidden rounded-sm border border-border bg-surface-subtle">
          <ProductArtwork
            name={activeProduct.name}
            garmentCategory={activeProduct.garmentCategory}
            imageSrc={activeProduct.primaryImage}
            colorHex={activeColorHex}
          />
        </div>
        <div className="min-w-0 flex-1">
          <div className="mb-0.5 flex flex-wrap items-center gap-2">
            <span className="rounded-sm bg-accent px-1.5 py-0.5 font-mono text-[10px] text-accent-foreground">
              FASHN VTON
            </span>
            <span className="font-mono text-[11px] text-muted-foreground">{activeSku}</span>
          </div>
          <h2 className="truncate text-sm font-semibold text-foreground">{activeProduct.name}</h2>
          <p className="font-mono text-[13px] font-medium tabular-nums text-foreground">
            {formatVnd(activePrice)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 border-t border-border pt-3">
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">Màu sắc</span>
          <select
            value={selectedColorName}
            onChange={(e) => onSelectColor(e.target.value)}
            className="h-10 rounded-md border border-border bg-surface-subtle px-2.5 text-[13px] text-foreground focus:border-primary focus:outline-none"
          >
            {colorOptions.map((c) => (
              <option key={c.name} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">Kích cỡ</span>
          <select
            value={selectedSize}
            onChange={(e) => onSelectSize(e.target.value)}
            className="h-10 rounded-md border border-border bg-surface-subtle px-2.5 font-mono text-[13px] text-foreground focus:border-primary focus:outline-none"
          >
            {sizeOptions.map((sz) => (
              <option key={sz} value={sz}>
                Size {sz}
              </option>
            ))}
          </select>
        </label>
      </div>

      {tryonProducts.length > 1 && (
        <div className="flex flex-wrap items-center gap-1.5 border-t border-border pt-3">
          <span className="font-mono text-[11px] text-muted-foreground">Đổi mẫu:</span>
          {tryonProducts.slice(0, 5).map((item) => {
            const isActive = activeProduct.slug === item.slug;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectProduct(item.slug)}
                className={`rounded-full border px-2.5 py-1 text-[11px] transition-colors ${
                  isActive
                    ? 'border-accent bg-surface-subtle font-medium text-accent'
                    : 'border-border bg-surface text-muted-foreground hover:text-foreground'
                }`}
              >
                {item.name}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
