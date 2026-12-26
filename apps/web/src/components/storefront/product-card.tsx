import Link from 'next/link';
import { formatVnd, isProductArReady } from '@/lib/format';
import type { StorefrontProductSummary } from '@/lib/storefront-types';
import { ProductArtwork } from './product-artwork';

export interface ProductCardProps {
  tenantSlug: string;
  product: StorefrontProductSummary;
}

export function ProductCard({ tenantSlug, product }: ProductCardProps) {
  const showArBadge = isProductArReady(product.arReady, product.garmentCategory);
  const firstColorHex = product.colors[0]?.hex ?? null;
  const subCategory =
    typeof product.attributes.sub_category === 'string'
      ? product.attributes.sub_category
      : undefined;

  return (
    <Link
      href={`/s/${tenantSlug}/products/${product.slug}`}
      className="group flex h-full flex-col gap-3 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
    >
      <div className="relative aspect-[3/4] w-full overflow-hidden rounded-sm bg-surface-subtle">
        <ProductArtwork
          name={product.name}
          garmentCategory={product.garmentCategory}
          imageSrc={product.primaryImage}
          colorHex={firstColorHex}
          subCategory={subCategory}
          className="transition-transform duration-300 group-hover:scale-[1.02]"
        />

        {showArBadge ? (
          <span
            role="status"
            className="absolute left-3 top-3 inline-flex items-center rounded-sm bg-accent px-2 py-0.5 font-mono text-xs font-medium text-accent-foreground"
          >
            AR
          </span>
        ) : null}

        {product.totalAvailableQty <= 0 ? (
          <span className="absolute right-3 top-3 inline-flex items-center rounded-sm bg-danger px-2 py-0.5 font-mono text-xs font-medium text-primary-foreground">
            Hết hàng
          </span>
        ) : null}
      </div>

      <div className="flex flex-col gap-1">
        <h3 className="line-clamp-2 text-sm font-medium leading-snug text-foreground group-hover:text-primary transition-colors">
          {product.name}
        </h3>
        <div className="flex items-center justify-between gap-2">
          <p className="font-mono text-xs text-muted-foreground tabular-nums sm:text-sm">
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
