import Link from 'next/link';
import { Sparkles } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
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
      className="group block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-lg"
    >
      <Card className="h-full overflow-hidden transition-colors group-hover:border-primary/60">
        <div className="relative aspect-[3/4] w-full overflow-hidden border-b border-border bg-surface-subtle">
          <ProductArtwork
            name={product.name}
            garmentCategory={product.garmentCategory}
            colorHex={firstColorHex}
            subCategory={subCategory}
            className="transition-transform duration-200 group-hover:scale-[1.02]"
          />

          {showArBadge ? (
            <Badge
              variant="accent"
              className="absolute left-2.5 top-2.5 px-2.5 py-1 text-xs font-semibold"
            >
              <Sparkles className="h-3 w-3" />
              AR
            </Badge>
          ) : null}

          {product.totalAvailableQty <= 0 ? (
            <Badge variant="danger" className="absolute right-2.5 top-2.5">
              Hết hàng
            </Badge>
          ) : null}
        </div>

        <div className="flex flex-col gap-1.5 p-3 sm:p-4">
          <p className="text-xs text-muted-foreground">{product.category.name}</p>
          <h3 className="line-clamp-2 min-h-[2.5rem] text-sm font-semibold leading-snug text-foreground">
            {product.name}
          </h3>

          <div className="mt-1 flex items-center justify-between gap-2">
            <span className="text-sm font-semibold tabular-nums text-primary sm:text-base">
              {formatVnd(product.minPriceVnd)}
            </span>

            {product.colors.length > 0 ? (
              <div className="flex items-center gap-1" aria-label="Màu sắc có sẵn">
                {product.colors.slice(0, 3).map((color) => (
                  <span
                    key={color.name}
                    title={color.name}
                    style={{ backgroundColor: color.hex ?? 'var(--color-border)' }}
                    className="h-3.5 w-3.5 rounded-full border border-border"
                  />
                ))}
              </div>
            ) : null}
          </div>

          <p className="text-xs text-muted-foreground">
            {product.totalAvailableQty > 0
              ? `Còn ${product.totalAvailableQty} sản phẩm · Size ${product.sizes.join(', ')}`
              : 'Tạm hết tồn kho'}
          </p>
        </div>
      </Card>
    </Link>
  );
}
