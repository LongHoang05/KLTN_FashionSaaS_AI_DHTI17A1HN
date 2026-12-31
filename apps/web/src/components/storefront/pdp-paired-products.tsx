'use client';

import Link from 'next/link';
import { EmptyState } from '@/components/ui';
import { formatVnd, isProductArReady, supportsVirtualTryOn } from '@/lib/format';
import type { PairedProductSuggestion } from '@/lib/storefront-types';
import { ProductArtwork } from './product-artwork';

export interface PdpPairedProductsProps {
  tenantSlug: string;
  pairedProducts: PairedProductSuggestion[];
}

export function PdpPairedProducts({ tenantSlug, pairedProducts }: PdpPairedProductsProps) {
  return (
    <section aria-label="Phối cùng sản phẩm còn tồn" className="mt-4 border-t border-border pt-12">
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-xl font-semibold text-foreground sm:text-2xl">
          Phối cùng sản phẩm còn tồn
        </h2>
        <span className="text-sm text-muted-foreground">
          Gợi ý từ AI Stylist · Đồng bộ tồn kho thời gian thực
        </span>
      </div>

      {pairedProducts.length === 0 ? (
        <EmptyState
          title="Chưa có gợi ý phối đồ còn hàng"
          description="Cửa hàng đang cập nhật thêm sản phẩm phối cùng cho mẫu này."
        />
      ) : (
        <div className="flex gap-4 overflow-x-auto pb-2 sm:grid sm:grid-cols-2 sm:gap-6 sm:overflow-visible lg:grid-cols-4">
          {pairedProducts.map((item) => {
            const itemCanTryOn = supportsVirtualTryOn(item);
            const itemShowAr =
              itemCanTryOn && isProductArReady(item.arReady, item.garmentCategory, itemCanTryOn);

            return (
              <Link
                key={item.id}
                href={`/s/${tenantSlug}/products/${item.slug}`}
                className="group flex w-56 shrink-0 flex-col gap-3 sm:w-auto"
              >
                <div className="relative aspect-[3/4] w-full overflow-hidden rounded-[6px] bg-surface-subtle">
                  <ProductArtwork
                    name={item.name}
                    imageSrc={item.primaryImage}
                    className="transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                  {itemShowAr ? (
                    <span className="absolute left-3 top-3 rounded-[4px] bg-accent px-2 py-0.5 font-mono text-[11px] text-accent-foreground">
                      AR
                    </span>
                  ) : null}
                  <span className="absolute right-3 top-3 rounded-[4px] bg-surface/95 px-2 py-0.5 font-mono text-[11px] tabular-nums text-foreground">
                    Score {item.compatibilityScore.toFixed(2)}
                  </span>
                </div>
                <div className="flex flex-col gap-1">
                  <h3 className="text-sm font-medium text-foreground transition-colors group-hover:text-primary">
                    {item.name}
                  </h3>
                  <p className="font-mono text-xs tabular-nums text-muted-foreground sm:text-sm">
                    {formatVnd(item.minPriceVnd)} · Còn {item.totalAvailableQty}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
