import Link from 'next/link';
import { formatVnd, isProductArReady, supportsVirtualTryOn } from '@/lib/format';
import type { StorefrontProductSummary } from '@/lib/storefront-types';
import { ProductArtwork } from './product-artwork';

export interface ProductCardProps {
  tenantSlug: string;
  product: StorefrontProductSummary;
  /** Optional real similarity score returned by /storefront/search (omitted in keyword fallback). */
  similarityScore?: number;
}

export function ProductCard({ tenantSlug, product, similarityScore }: ProductCardProps) {
  const canTryOn = supportsVirtualTryOn(product);
  const showArBadge = canTryOn && isProductArReady(product.arReady, product.garmentCategory, canTryOn);

  return (
    <Link
      href={`/s/${tenantSlug}/products/${product.slug}`}
      className="group flex h-full flex-col gap-3 rounded-[6px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
    >
      <div className="relative aspect-[3/4] w-full overflow-hidden rounded-[6px] bg-surface-subtle">
        <ProductArtwork
          name={product.name}
          imageSrc={product.primaryImage}
          className="transition-transform duration-300 group-hover:scale-[1.02]"
        />

        {showArBadge ? (
          <span
            role="status"
            className="absolute left-3 top-3 inline-flex items-center rounded-[4px] bg-accent px-2 py-0.5 font-mono text-[11px] font-medium text-accent-foreground"
          >
            AR
          </span>
        ) : null}

        {typeof similarityScore === 'number' ? (
          <span
            aria-label={`Độ tương đồng ${similarityScore.toFixed(2)}`}
            className="absolute right-3 top-3 inline-flex items-center rounded-[4px] bg-primary px-2 py-0.5 font-mono text-[11px] font-medium text-primary-foreground tabular-nums"
          >
            {similarityScore.toFixed(2)}
          </span>
        ) : product.totalAvailableQty <= 0 ? (
          <span className="absolute right-3 top-3 inline-flex items-center rounded-[4px] bg-danger px-2 py-0.5 font-mono text-[11px] font-medium text-primary-foreground">
            Hết hàng
          </span>
        ) : null}
      </div>

      <div className="flex flex-col gap-1">
        <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
          {product.category.name}
        </p>
        <h3 className="line-clamp-2 text-sm font-medium leading-snug text-foreground transition-colors group-hover:text-primary">
          {product.name}
        </h3>
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-semibold tabular-nums text-foreground">
            {formatVnd(product.minPriceVnd)}
          </p>
          {product.colors.length > 0 ? (
            <div className="flex items-center gap-1" aria-label="Màu sắc có sẵn">
              {product.colors.slice(0, 3).map((color) => (
                <span
                  key={color.name}
                  title={color.name}
                  style={{ backgroundColor: color.hex ?? 'var(--color-border)' }}
                  className="h-3 w-3 rounded-full border border-border"
                />
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </Link>
  );
}
