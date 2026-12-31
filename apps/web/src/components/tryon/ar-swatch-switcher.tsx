'use client';

import type { StorefrontProductSummary } from '@/lib/storefront-types';

export interface ArSwatchSwitcherProps {
  swatches: Array<{ name: string; hex: string | null }>;
  selectedColorName: string;
  onSelectColor: (colorName: string) => void;
  tryonProducts: StorefrontProductSummary[];
  activeProductSlug: string | null;
  onSelectProduct: (slug: string) => void;
}

export function ArSwatchSwitcher({
  swatches,
  selectedColorName,
  onSelectColor,
  tryonProducts,
  activeProductSlug,
  onSelectProduct,
}: ArSwatchSwitcherProps) {
  return (
    <section aria-label="Đổi nhanh mẫu áo khác" className="mb-6 flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-mono text-xs uppercase tracking-wider text-foreground">
          ĐỔI NHANH MẪU ÁO KHÁC (không tắt camera):
        </h2>
        <span className="font-mono text-xs text-muted-foreground">
          {swatches.length} biến thể màu
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {swatches.map((swatch) => {
          const isSelected = swatch.name === selectedColorName;
          return (
            <button
              key={swatch.name}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onSelectColor(swatch.name)}
              className={`flex min-h-[56px] items-center justify-center gap-2 rounded-md px-4 py-3 text-sm transition-colors ${
                isSelected
                  ? 'border-2 border-accent bg-surface-subtle font-semibold text-foreground'
                  : 'border border-border bg-surface text-foreground hover:bg-surface-subtle'
              }`}
            >
              <span
                className="h-3.5 w-3.5 shrink-0 rounded-full border border-border"
                style={{ backgroundColor: swatch.hex ?? '#E2E8F0' }}
                aria-hidden="true"
              />
              <span className="truncate">
                {swatch.name}
                {isSelected ? '*' : ''}
              </span>
            </button>
          );
        })}
      </div>

      {tryonProducts.length > 1 && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span className="font-mono text-[11px] text-muted-foreground">Sản phẩm AR khác:</span>
          {tryonProducts.slice(0, 6).map((item) => {
            const selected = activeProductSlug === item.slug;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectProduct(item.slug)}
                className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                  selected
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
    </section>
  );
}
