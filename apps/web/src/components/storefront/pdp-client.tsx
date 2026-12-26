'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Camera,
  Check,
  ChevronRight,
  MessageSquare,
  Ruler,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import { ArCameraConsentModal, VtonPhotoConsentCheckbox } from '@/components/consent';
import {
  AuthQuotaGuardBanner,
  Badge,
  Button,
  Card,
  EmptyState,
  Modal,
  ProductDetailSkeleton,
} from '@/components/ui';
import { addToTenantCart } from '@/lib/cart-storage';
import { formatVnd, isProductArReady } from '@/lib/format';
import type {
  ProductVariantItem,
  StoreConfig,
  StorefrontProductDetail,
} from '@/lib/storefront-types';
import { ProductArtwork } from './product-artwork';

export interface PdpClientProps {
  store: StoreConfig;
  product: StorefrontProductDetail;
  previewState?: string;
}

const ALL_SIZE_ORDER = ['S', 'M', 'L', 'XL', 'XXL'];

export function PdpClient({ store, product, previewState }: PdpClientProps) {
  const router = useRouter();
  const initialVariant =
    product.variants.find((v) => v.availableQty > 0) ?? product.variants[0] ?? null;

  const [selectedColor, setSelectedColor] = useState<string>(
    initialVariant?.colorName ?? product.colors[0]?.name ?? '',
  );
  const [selectedSize, setSelectedSize] = useState<string>(initialVariant?.size ?? '');
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [sizeChartOpen, setSizeChartOpen] = useState(false);
  const [arConsentOpen, setArConsentOpen] = useState(false);
  const [vtonModalOpen, setVtonModalOpen] = useState(false);
  const [addedFeedback, setAddedFeedback] = useState(false);

  const availableSizesForColor = useMemo(() => {
    const map = new Map<string, ProductVariantItem>();
    for (const variant of product.variants) {
      if (!selectedColor || variant.colorName === selectedColor) {
        map.set(variant.size, variant);
      }
    }
    return map;
  }, [product.variants, selectedColor]);

  const activeVariant =
    availableSizesForColor.get(selectedSize) ??
    Array.from(availableSizesForColor.values())[0] ??
    initialVariant;

  const showArButton = isProductArReady(product.arReady, product.garmentCategory);
  const subCategory =
    typeof product.attributes.sub_category === 'string'
      ? product.attributes.sub_category
      : undefined;
  const materialList = Array.isArray(product.attributes.material)
    ? product.attributes.material.map(String).join(' / ')
    : 'Cotton';

  if (previewState === 'loading') {
    return <ProductDetailSkeleton />;
  }

  function handleSelectColor(colorName: string) {
    setSelectedColor(colorName);
    const matching = product.variants.filter((v) => v.colorName === colorName);
    const preferred = matching.find((v) => v.size === selectedSize && v.availableQty > 0);
    const fallback = matching.find((v) => v.availableQty > 0) ?? matching[0];
    if (!preferred && fallback) {
      setSelectedSize(fallback.size);
    }
  }

  function handleAddToCart() {
    if (!activeVariant || activeVariant.availableQty <= 0) return;
    addToTenantCart(store.slug, {
      variantId: activeVariant.id,
      productId: product.id,
      productSlug: product.slug,
      productName: product.name,
      sku: activeVariant.sku,
      colorName: activeVariant.colorName,
      colorHex: activeVariant.colorHex,
      size: activeVariant.size,
      priceVnd: activeVariant.priceVnd,
      qty: 1,
      maxQty: activeVariant.availableQty,
    });
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 2200);
  }

  const gallerySlots =
    product.images.length > 0
      ? product.images
      : [{ id: 'default-slot', storagePath: '', isPrimary: true, isFlatlay: true, isTryonReady: false, sortOrder: 0 }];

  const sizeChartEntries = Object.entries(product.sizeChartJson);
  const displaySizes = ALL_SIZE_ORDER.filter(
    (s) => availableSizesForColor.has(s) || product.sizeChartJson[s] !== undefined,
  );

  return (
    <div className="space-y-10 pb-20 md:pb-4">
      {/* Breadcrumb */}
      <nav aria-label="Đường dẫn" className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
        <Link href={`/s/${store.slug}`} className="hover:text-foreground">
          Trang chủ
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <Link href={`/s/${store.slug}/products?category=${product.category.slug}`} className="hover:text-foreground">
          {product.category.name}
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <span className="font-medium text-foreground">{product.name}</span>
      </nav>

      {/* Main 2-column PDP matching wireframe SCR-05 */}
      <section className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        {/* Left: Main Gallery + Thumbnails */}
        <div className="space-y-3">
          <div className="relative aspect-[3/4] w-full overflow-hidden rounded-lg border border-border bg-surface-subtle">
            <ProductArtwork
              name={`${product.name} - ${activeVariant?.colorName ?? ''}`}
              garmentCategory={product.garmentCategory}
              colorHex={activeVariant?.colorHex ?? product.colors[0]?.hex}
              subCategory={subCategory}
            />
            {showArButton ? (
              <Badge variant="accent" className="absolute left-3 top-3 px-3 py-1">
                <Sparkles className="h-3.5 w-3.5" />
                AR Ready
              </Badge>
            ) : null}
          </div>

          <div className="grid grid-cols-4 gap-3">
            {gallerySlots.slice(0, 4).map((slot, index) => (
              <button
                key={slot.id}
                type="button"
                onClick={() => setSelectedImageIdx(index)}
                aria-label={`Xem ảnh ${index + 1}`}
                className={`aspect-square overflow-hidden rounded-md border transition-colors cursor-pointer ${
                  selectedImageIdx === index
                    ? 'border-primary ring-2 ring-primary/30'
                    : 'border-border hover:border-primary/50'
                }`}
              >
                <ProductArtwork
                  name={`Ảnh thu nhỏ ${index + 1}`}
                  garmentCategory={product.garmentCategory}
                  colorHex={activeVariant?.colorHex ?? product.colors[0]?.hex}
                  subCategory={subCategory}
                  className="p-2"
                />
              </button>
            ))}
          </div>
        </div>

        {/* Right: Product Info, Variants, Size Chart, Try-on & Single Primary CTA */}
        <div className="space-y-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline">{product.category.name}</Badge>
              <Badge variant="outline">Form {product.fitType}</Badge>
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {product.name}
            </h1>
            <div className="flex flex-wrap items-baseline gap-3">
              <span className="text-2xl font-semibold tabular-nums text-primary">
                {formatVnd(activeVariant?.priceVnd ?? product.minPriceVnd)}
              </span>
              {activeVariant ? (
                <span className="font-mono text-xs text-muted-foreground">
                  SKU: {activeVariant.sku}
                </span>
              ) : null}
            </div>
          </div>

          <p className="text-sm leading-relaxed text-muted-foreground">{product.description}</p>

          {/* Color Selector */}
          {product.colors.length > 0 ? (
            <div className="space-y-2">
              <p className="text-sm font-medium text-foreground">
                Màu sắc: <span className="text-muted-foreground">{selectedColor}</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {product.colors.map((color) => {
                  const isActive = selectedColor === color.name;
                  return (
                    <button
                      key={color.name}
                      type="button"
                      onClick={() => handleSelectColor(color.name)}
                      className={`inline-flex min-h-11 items-center gap-2 rounded-md border px-3 text-sm font-medium transition-colors cursor-pointer ${
                        isActive
                          ? 'border-primary bg-surface-subtle text-foreground ring-1 ring-primary'
                          : 'border-border bg-surface text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      <span
                        style={{ backgroundColor: color.hex ?? 'var(--color-border)' }}
                        className="h-4 w-4 rounded-full border border-border"
                      />
                      <span>{color.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {/* Size Selector + Size Chart Trigger */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-medium text-foreground">
                Kích cỡ: <span className="text-muted-foreground">{activeVariant?.size ?? '—'}</span>
              </p>
              <Button variant="ghost" size="sm" onClick={() => setSizeChartOpen(true)}>
                <Ruler className="h-4 w-4 text-accent" />
                <span>Xem bảng size S–XXL</span>
              </Button>
            </div>

            <div className="flex flex-wrap gap-2">
              {(displaySizes.length > 0 ? displaySizes : product.sizes).map((size) => {
                const variant = availableSizesForColor.get(size);
                const outOfStock = !variant || variant.availableQty <= 0;
                const isSelected = activeVariant?.size === size;

                return (
                  <button
                    key={size}
                    type="button"
                    disabled={outOfStock}
                    onClick={() => setSelectedSize(size)}
                    className={`min-h-11 min-w-12 rounded-md border px-3 text-sm font-medium transition-colors ${
                      outOfStock
                        ? 'cursor-not-allowed border-border bg-surface-subtle text-muted-foreground/50 line-through'
                        : isSelected
                          ? 'cursor-pointer border-primary bg-primary text-primary-foreground'
                          : 'cursor-pointer border-border bg-surface text-foreground hover:border-primary/60'
                    }`}
                  >
                    {size}
                  </button>
                );
              })}
            </div>

            <p className="text-xs text-muted-foreground">
              {activeVariant && activeVariant.availableQty > 0
                ? `Còn lại: ${activeVariant.availableQty} sản phẩm khả dụng`
                : 'Biến thể hiện tại tạm hết hàng'}
            </p>
          </div>

          {/* Try-On Row: AR (Must) + VTON (Should) */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {showArButton ? (
              <Button variant="accent" onClick={() => setArConsentOpen(true)}>
                <Camera className="h-4 w-4" />
                <span>Thử nhanh AR</span>
              </Button>
            ) : (
              <Button variant="outline" disabled>
                <Camera className="h-4 w-4" />
                <span>AR chỉ áp dụng cho Áo (TOP)</span>
              </Button>
            )}

            <Button variant="outline" onClick={() => setVtonModalOpen(true)}>
              <Sparkles className="h-4 w-4 text-accent" />
              <span>AI VTON nét cao</span>
            </Button>
          </div>

          {/* Primary CTA Row — STRICTLY 1 Primary CTA */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Button
              variant="primary"
              size="lg"
              className="sm:col-span-2"
              disabled={!activeVariant || activeVariant.availableQty <= 0}
              onClick={handleAddToCart}
            >
              {addedFeedback ? (
                <>
                  <Check className="h-4 w-4" />
                  <span>Đã thêm vào giỏ ({activeVariant?.size})</span>
                </>
              ) : (
                <>
                  <ShoppingBag className="h-4 w-4" />
                  <span>Thêm vào giỏ hàng</span>
                </>
              )}
            </Button>

            <Link href={`/s/${store.slug}/products`} className="w-full">
              <Button variant="outline" size="lg" className="w-full">
                <MessageSquare className="h-4 w-4 text-accent" />
                <span>Hỏi AI</span>
              </Button>
            </Link>
          </div>

          {/* Specs & Shop Policy Strip */}
          <div className="rounded-md border border-border bg-surface-subtle px-4 py-3 text-xs text-muted-foreground">
            Form: <strong className="text-foreground">{product.fitType}</strong> · Chất liệu:{' '}
            <strong className="text-foreground">{materialList}</strong> · Đổi size trong{' '}
            <strong className="text-foreground">{store.exchangeWindowDays} ngày</strong>
          </div>
        </div>
      </section>

      {/* Paired Outfit Recommendations (In-stock only, C_cat + C_color) */}
      <section aria-label="Gợi ý phối cùng" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-semibold text-foreground sm:text-xl">
              Gợi ý phối cùng (Còn hàng)
            </h2>
            <p className="text-xs text-muted-foreground">
              Chọn lọc sản phẩm bổ trợ cùng cửa hàng theo độ tương hợp màu sắc & danh mục
            </p>
          </div>
        </div>

        {product.pairedProducts.length === 0 ? (
          <EmptyState
            title="Chưa có gợi ý phối đồ còn hàng"
            description="Cửa hàng đang cập nhật thêm sản phẩm phối cùng cho mẫu này."
          />
        ) : (
          <div className="flex gap-4 overflow-x-auto pb-2 md:grid md:grid-cols-4 md:overflow-visible">
            {product.pairedProducts.map((item) => (
              <Link
                key={item.id}
                href={`/s/${store.slug}/products/${item.slug}`}
                className="w-56 shrink-0 md:w-auto"
              >
                <Card className="h-full overflow-hidden transition-colors hover:border-primary/60">
                  <div className="relative aspect-[3/4] w-full border-b border-border bg-surface-subtle">
                    <ProductArtwork
                      name={item.name}
                      garmentCategory={item.garmentCategory}
                      colorHex={item.colorHex}
                    />
                    <Badge variant="accent" className="absolute right-2.5 top-2.5 tabular-nums">
                      Score {item.compatibilityScore.toFixed(2)}
                    </Badge>
                  </div>
                  <div className="space-y-1 p-3">
                    <h3 className="line-clamp-2 text-sm font-semibold text-foreground">
                      {item.name}
                    </h3>
                    <p className="text-sm font-semibold tabular-nums text-primary">
                      {formatVnd(item.minPriceVnd)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Còn {item.totalAvailableQty} sản phẩm
                    </p>
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Mobile Sticky Bottom CTA above Bottom Nav (matching wireframe image12.png) */}
      <div className="fixed inset-x-0 bottom-14 z-20 border-t border-border bg-surface px-4 py-2.5 shadow-xs md:hidden">
        <div className="grid grid-cols-2 gap-2.5">
          <Button
            variant="outline"
            onClick={() => (showArButton ? setArConsentOpen(true) : setVtonModalOpen(true))}
          >
            <span>Thử AR / VTON</span>
          </Button>
          <Button
            variant="primary"
            disabled={!activeVariant || activeVariant.availableQty <= 0}
            onClick={handleAddToCart}
          >
            <span>{addedFeedback ? 'Đã thêm ✓' : 'Thêm vào giỏ'}</span>
          </Button>
        </div>
      </div>

      {/* Size Chart Modal */}
      <Modal
        open={sizeChartOpen}
        onClose={() => setSizeChartOpen(false)}
        title="Bảng thông số kích cỡ (S–XXL)"
        description="Tham khảo chiều cao (cm) và cân nặng (kg) phù hợp với form dáng sản phẩm."
      >
        {sizeChartEntries.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Sản phẩm chưa có bảng size chi tiết. Bạn có thể hỏi AI Stylist để được tư vấn thêm.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-md border border-border">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface-subtle text-xs font-semibold uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5">Size</th>
                  <th className="px-4 py-2.5">Chiều cao (cm)</th>
                  <th className="px-4 py-2.5">Cân nặng (kg)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border tabular-nums">
                {sizeChartEntries.map(([sizeKey, range]) => (
                  <tr key={sizeKey} className="bg-surface">
                    <td className="px-4 py-2.5 font-semibold text-foreground">{sizeKey}</td>
                    <td className="px-4 py-2.5 text-muted-foreground">
                      {range.h[0]} – {range.h[1]} cm
                    </td>
                    <td className="px-4 py-2.5 text-muted-foreground">
                      {range.w[0]} – {range.w[1]} kg
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Modal>

      {/* Consent 2 Modal (AR_CAMERA_LOCAL) */}
      <ArCameraConsentModal
        tenantSlug={store.slug}
        open={arConsentOpen}
        onClose={() => setArConsentOpen(false)}
        onGranted={() => {
          setArConsentOpen(false);
          router.push(`/s/${store.slug}/tryon/ar?product=${encodeURIComponent(product.slug)}`);
        }}
      />

      {/* Consent 3 + Customer Auth Guard Modal for FASHN VTON v1.5 */}
      <Modal
        open={vtonModalOpen}
        onClose={() => setVtonModalOpen(false)}
        title="Thử đồ AI nét cao (FASHN VTON v1.5)"
        description="Yêu cầu tài khoản khách hàng đã đăng nhập và đồng ý xử lý ảnh tạm thời (TTL 24 giờ)."
      >
        <div className="space-y-4">
          <AuthQuotaGuardBanner
            tone="warning"
            title="Cần đăng nhập tài khoản Customer để tạo ảnh VTON"
            description="Tài khoản khách vãng lai có thể dùng AR Overlay miễn phí ngay. Đăng nhập sẽ giữ nguyên giỏ hàng hiện tại của bạn."
            action={
              <Link href={`/login?next=${encodeURIComponent(`/s/${store.slug}/tryon/vton?product=${product.slug}`)}`}>
                <Button variant="outline" size="sm">
                  Đăng nhập
                </Button>
              </Link>
            }
          />

          <VtonPhotoConsentCheckbox
            tenantSlug={store.slug}
            onCancel={() => setVtonModalOpen(false)}
            onConfirm={() => {
              setVtonModalOpen(false);
              router.push(`/s/${store.slug}/tryon/vton?product=${encodeURIComponent(product.slug)}`);
            }}
          />
        </div>
      </Modal>
    </div>
  );
}
