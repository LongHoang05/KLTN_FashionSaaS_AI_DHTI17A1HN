'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Box,
  Check,
  CheckCircle2,
  Ruler,
  ShoppingBag,
  Sparkles,
  Truck,
} from 'lucide-react';
import { ArCameraConsentModal, VtonPhotoConsentCheckbox } from '@/components/consent';
import {
  AuthQuotaGuardBanner,
  Button,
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

  if (previewState === 'loading') {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-8">
        <ProductDetailSkeleton />
      </div>
    );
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

  // Primary lookbook view + secondary detail angle (matches Stitch SCR-05)
  const galleryItems: Array<{ id: string; src: string | null; label: string }> = [
    ...(product.images.length > 0
      ? product.images.map((img, i) => ({
          id: img.id,
          src: img.storagePath,
          label: i === 0 ? 'Góc chính diện' : `Góc nhìn ${i + 1}`,
        }))
      : [{ id: 'primary', src: product.primaryImage, label: 'Góc chính diện' }]),
    {
      id: 'editorial-detail',
      src: null,
      label: 'Chi tiết phom dáng',
    },
  ];

  const activeImage = galleryItems[selectedImageIdx] ?? galleryItems[0];
  const sizeChartEntries = Object.entries(product.sizeChartJson);

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-10 px-4 py-8 pb-24 sm:px-8 sm:py-10 md:pb-12">
      {/* Breadcrumb (Matches Stitch SCR-05) */}
      <nav aria-label="Đường dẫn" className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <Link href={`/s/${store.slug}`} className="transition-colors hover:text-foreground">
          Trang chủ
        </Link>
        <span>/</span>
        <Link
          href={`/s/${store.slug}/products?category=${product.category.slug}`}
          className="transition-colors hover:text-foreground"
        >
          {product.category.name}
        </Link>
        <span>/</span>
        <span className="text-foreground">{product.name}</span>
      </nav>

      {/* 12-Column Editorial Product Detail (Matches Stitch SCR-05) */}
      <section className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-12">
        {/* Left: 3:4 Lookbook Gallery with vertical thumbnail rail on desktop */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-12 lg:col-span-7">
          <div className="order-2 flex gap-3 sm:order-1 sm:col-span-2 sm:flex-col">
            {galleryItems.slice(0, 4).map((slot, index) => (
              <button
                key={slot.id}
                type="button"
                onClick={() => setSelectedImageIdx(index)}
                aria-label={slot.label}
                className={`aspect-[3/4] w-20 shrink-0 cursor-pointer overflow-hidden rounded-sm bg-surface-subtle transition-opacity sm:w-full ${
                  selectedImageIdx === index
                    ? 'border-2 border-primary opacity-100'
                    : 'border border-border opacity-75 hover:opacity-100'
                }`}
              >
                <ProductArtwork
                  name={slot.label}
                  garmentCategory={product.garmentCategory}
                  imageSrc={slot.src}
                  colorHex={activeVariant?.colorHex ?? product.colors[0]?.hex}
                  subCategory={subCategory}
                />
              </button>
            ))}
          </div>

          <div className="relative order-1 aspect-[3/4] w-full overflow-hidden rounded-md bg-surface-subtle sm:order-2 sm:col-span-10">
            <ProductArtwork
              name={`${product.name} — ${activeImage?.label ?? ''}`}
              garmentCategory={product.garmentCategory}
              imageSrc={activeImage?.src}
              colorHex={activeVariant?.colorHex ?? product.colors[0]?.hex}
              subCategory={subCategory}
              priority
            />
            {showArButton ? (
              <span
                role="status"
                className="absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-sm bg-accent px-2.5 py-1 font-mono text-xs text-accent-foreground"
              >
                <Box className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Hỗ trợ AR</span>
              </span>
            ) : null}
          </div>
        </div>

        {/* Right: Product Info & Actions */}
        <div className="flex flex-col gap-6 pt-1 lg:col-span-5">
          {/* Header Meta: SKU + Real-time Stock Dot + Title + Mono Price */}
          <div className="flex flex-col gap-2 border-b border-border pb-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              {activeVariant ? (
                <span className="font-mono text-xs text-muted-foreground tabular-nums sm:text-sm">
                  SKU: {activeVariant.sku}
                </span>
              ) : null}
              <span
                className={`inline-flex items-center gap-1.5 text-sm font-medium tabular-nums ${
                  activeVariant && activeVariant.availableQty > 0 ? 'text-success' : 'text-danger'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    activeVariant && activeVariant.availableQty > 0 ? 'bg-success' : 'bg-danger'
                  }`}
                />
                {activeVariant && activeVariant.availableQty > 0
                  ? `Còn ${activeVariant.availableQty} sản phẩm`
                  : 'Tạm hết hàng'}
              </span>
            </div>

            <h1 className="font-display text-2xl font-semibold leading-snug text-foreground sm:text-3xl">
              {product.name}
            </h1>

            <p className="pt-1 font-mono text-2xl font-medium tabular-nums text-foreground">
              {formatVnd(activeVariant?.priceVnd ?? product.minPriceVnd)}
            </p>
          </div>

          {/* Color Selector (if > 1 color) */}
          {product.colors.length > 1 ? (
            <div className="flex flex-col gap-2.5">
              <span className="text-sm font-medium text-foreground">
                Màu sắc: <span className="font-normal text-muted-foreground">{selectedColor}</span>
              </span>
              <div className="flex flex-wrap gap-2">
                {product.colors.map((color) => {
                  const isActive = selectedColor === color.name;
                  return (
                    <button
                      key={color.name}
                      type="button"
                      onClick={() => handleSelectColor(color.name)}
                      className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md border px-3 text-sm font-medium transition-colors ${
                        isActive
                          ? 'border-2 border-primary bg-surface-subtle text-primary'
                          : 'border-border bg-surface text-foreground hover:border-primary/60'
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

          {/* 5-Column Size Selector (S–XXL, Matches Stitch SCR-05) */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-foreground">Chọn kích cỡ</span>
              <button
                type="button"
                onClick={() => setSizeChartOpen(true)}
                className="inline-flex min-h-11 cursor-pointer items-center gap-1 text-sm text-muted-foreground underline underline-offset-4 transition-colors hover:text-foreground"
              >
                <Ruler className="h-4 w-4" aria-hidden="true" />
                <span>Hướng dẫn chọn size</span>
              </button>
            </div>

            <div className="grid grid-cols-5 gap-2.5" role="radiogroup" aria-label="Kích cỡ">
              {ALL_SIZE_ORDER.map((size) => {
                const variant = availableSizesForColor.get(size);
                const outOfStock = !variant || variant.availableQty <= 0;
                const isSelected = activeVariant?.size === size;

                return (
                  <button
                    key={size}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    disabled={outOfStock}
                    onClick={() => setSelectedSize(size)}
                    className={`min-h-11 rounded-md font-mono text-sm transition-colors ${
                      outOfStock
                        ? 'cursor-not-allowed border border-border bg-surface-subtle text-muted-foreground/45 line-through'
                        : isSelected
                          ? 'cursor-pointer border-2 border-primary bg-surface-subtle font-semibold text-primary'
                          : 'cursor-pointer border border-border bg-surface text-foreground hover:border-primary'
                    }`}
                  >
                    {size}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Primary & Secondary AI/AR CTAs (Max 1 filled Primary CTA — Matches Stitch SCR-05) */}
          <div className="flex flex-col gap-3 pt-2">
            <Button
              variant="primary"
              size="lg"
              className="w-full"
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

            <div className="grid grid-cols-2 gap-3">
              {showArButton ? (
                <button
                  type="button"
                  onClick={() => setArConsentOpen(true)}
                  className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-md border border-accent bg-surface px-4 py-2.5 text-sm font-medium text-accent transition-colors hover:bg-surface-subtle"
                >
                  <Box className="h-4 w-4" aria-hidden="true" />
                  <span>Thử đồ AR</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled
                  className="inline-flex min-h-11 cursor-not-allowed items-center justify-center gap-2 rounded-md border border-border bg-surface-subtle px-3 py-2.5 text-xs font-medium text-muted-foreground opacity-65"
                >
                  <Box className="h-4 w-4" aria-hidden="true" />
                  <span>AR chỉ cho Áo</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setVtonModalOpen(true)}
                className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-md border border-border bg-surface px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-subtle"
              >
                <Sparkles className="h-4 w-4 text-accent" aria-hidden="true" />
                <span>Thử đồ AI nét cao</span>
              </button>
            </div>
          </div>

          {/* Product Details & Shop Policy Checklist */}
          <div className="flex flex-col gap-3 border-t border-border pt-6 text-sm text-muted-foreground">
            <p className="leading-relaxed">{product.description}</p>
            <ul className="flex flex-col gap-2">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-success" aria-hidden="true" />
                <span>
                  Đổi size miễn phí trong {store.exchangeWindowDays} ngày tại cửa hàng hoặc online
                </span>
              </li>
              <li className="flex items-center gap-2">
                <Truck className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <span>{store.shippingPolicyNote}</span>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* Horizontal Row: "Phối cùng sản phẩm còn tồn" (Matches Stitch SCR-05) */}
      <section aria-label="Phối cùng sản phẩm còn tồn" className="mt-4 border-t border-border pt-12">
        <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-xl font-semibold text-foreground sm:text-2xl">
            Phối cùng sản phẩm còn tồn
          </h2>
          <span className="text-sm text-muted-foreground">Đồng bộ tồn kho theo thời gian thực</span>
        </div>

        {product.pairedProducts.length === 0 ? (
          <EmptyState
            title="Chưa có gợi ý phối đồ còn hàng"
            description="Cửa hàng đang cập nhật thêm sản phẩm phối cùng cho mẫu này."
          />
        ) : (
          <div className="flex gap-4 overflow-x-auto pb-2 sm:grid sm:grid-cols-2 sm:gap-6 sm:overflow-visible lg:grid-cols-4">
            {product.pairedProducts.map((item) => (
              <Link
                key={item.id}
                href={`/s/${store.slug}/products/${item.slug}`}
                className="group flex w-56 shrink-0 flex-col gap-3 sm:w-auto"
              >
                <div className="relative aspect-[3/4] w-full overflow-hidden rounded-sm bg-surface-subtle">
                  <ProductArtwork
                    name={item.name}
                    garmentCategory={item.garmentCategory}
                    imageSrc={item.primaryImage}
                    colorHex={item.colorHex}
                    className="transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                  <span className="absolute right-3 top-3 rounded-sm bg-accent px-2 py-0.5 font-mono text-xs text-accent-foreground tabular-nums">
                    Score {item.compatibilityScore.toFixed(2)}
                  </span>
                </div>
                <div className="flex flex-col gap-1">
                  <h3 className="text-sm font-medium text-foreground transition-colors group-hover:text-primary">
                    {item.name}
                  </h3>
                  <p className="font-mono text-xs text-muted-foreground tabular-nums sm:text-sm">
                    {formatVnd(item.minPriceVnd)} · Còn {item.totalAvailableQty}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Mobile Sticky Bottom CTA above Bottom Nav (Matches wireframe image12.png) */}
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
        title="Hướng dẫn chọn kích cỡ (S–XXL)"
        description="Tham khảo chiều cao (cm) và cân nặng (kg) phù hợp với phom dáng sản phẩm."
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
                    <td className="px-4 py-2.5 font-mono font-semibold text-foreground">{sizeKey}</td>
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
              <Link
                href={`/login?next=${encodeURIComponent(`/s/${store.slug}/tryon/vton?product=${product.slug}`)}`}
              >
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
              router.push(
                `/s/${store.slug}/tryon/vton?product=${encodeURIComponent(product.slug)}`,
              );
            }}
          />
        </div>
      </Modal>
    </div>
  );
}
