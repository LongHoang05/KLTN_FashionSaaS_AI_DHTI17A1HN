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
  Modal,
  ProductDetailSkeleton,
} from '@/components/ui';
import { addToTenantCart } from '@/lib/cart-storage';
import { formatVnd, isProductArReady, supportsVirtualTryOn } from '@/lib/format';
import type {
  ProductVariantItem,
  StoreConfig,
  StorefrontProductDetail,
} from '@/lib/storefront-types';
import { ProductArtwork } from './product-artwork';
import { PdpPairedProducts } from './pdp-paired-products';
import { PdpSizeChartModal } from './pdp-size-chart-modal';

export interface PdpClientProps {
  store: StoreConfig;
  product: StorefrontProductDetail;
  previewState?: string;
}

const DEFAULT_APPAREL_SIZE_ORDER = ['S', 'M', 'L', 'XL', 'XXL'];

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

  const sizeOptions = useMemo(() => {
    const uniqueVariantSizes = Array.from(availableSizesForColor.keys());
    const hasApparelSizes = uniqueVariantSizes.some((s) => DEFAULT_APPAREL_SIZE_ORDER.includes(s));
    if (hasApparelSizes) {
      return DEFAULT_APPAREL_SIZE_ORDER;
    }
    return uniqueVariantSizes.length > 0 ? uniqueVariantSizes : product.sizes;
  }, [availableSizesForColor, product.sizes]);

  const activeVariant =
    availableSizesForColor.get(selectedSize) ??
    Array.from(availableSizesForColor.values())[0] ??
    initialVariant;

  const canTryOn = supportsVirtualTryOn(product);
  const showArButton =
    canTryOn && isProductArReady(product.arReady, product.garmentCategory, canTryOn);

  if (previewState === 'loading') {
    return (
      <div className="mx-auto max-w-[1280px] px-4 py-10 sm:px-6 lg:px-8">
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
      thumbnailUrl: product.primaryImage,
    });
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 2200);
  }

  const galleryItems: Array<{ id: string; src: string | null; label: string }> =
    product.images.length > 0
      ? product.images.map((img, i) => ({
          id: img.id,
          src: img.storagePath,
          label: i === 0 ? 'Góc chính diện' : `Góc nhìn ${i + 1}`,
        }))
      : [{ id: 'primary', src: product.primaryImage, label: 'Góc chính diện' }];

  const activeImage = galleryItems[selectedImageIdx] ?? galleryItems[0];
  const sizeChartEntries = Object.entries(product.sizeChartJson);

  return (
    <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-10 px-4 py-8 pb-24 sm:px-6 sm:py-10 md:pb-12 lg:px-8">
      {/* Breadcrumb */}
      <nav
        aria-label="Đường dẫn"
        className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground"
      >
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

      {/* 12-Column Editorial Product Detail */}
      <section className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-12">
        {/* Left: 3:4 Gallery */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-12 lg:col-span-7">
          {galleryItems.length > 1 ? (
            <div className="order-2 flex gap-3 sm:order-1 sm:col-span-2 sm:flex-col">
              {galleryItems.slice(0, 4).map((slot, index) => (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => setSelectedImageIdx(index)}
                  aria-label={slot.label}
                  className={`aspect-[3/4] w-20 shrink-0 cursor-pointer overflow-hidden rounded-[6px] bg-surface-subtle transition-opacity sm:w-full ${
                    selectedImageIdx === index
                      ? 'border-2 border-primary opacity-100'
                      : 'border border-border opacity-75 hover:opacity-100'
                  }`}
                >
                  <ProductArtwork name={slot.label} imageSrc={slot.src} />
                </button>
              ))}
            </div>
          ) : null}

          <div
            className={`relative order-1 aspect-[3/4] w-full overflow-hidden rounded-[8px] bg-surface-subtle sm:order-2 ${
              galleryItems.length > 1 ? 'sm:col-span-10' : 'sm:col-span-12'
            }`}
          >
            <ProductArtwork
              name={`${product.name} — ${activeImage?.label ?? ''}`}
              imageSrc={activeImage?.src}
              priority
            />
            {showArButton ? (
              <span
                role="status"
                className="absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-[4px] bg-accent px-2.5 py-1 font-mono text-xs text-accent-foreground"
              >
                <Box className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Hỗ trợ AR</span>
              </span>
            ) : null}
          </div>
        </div>

        {/* Right: Product Info & Actions */}
        <div className="flex flex-col gap-6 pt-1 lg:col-span-5">
          {/* Header Meta: SKU + Real-time Stock Dot + Title + Price */}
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

          {/* Color Selector */}
          {product.colors.length > 0 ? (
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
                      className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-[6px] border px-3 text-sm font-medium transition-colors ${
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

          {/* Size Selector */}
          {sizeOptions.length > 0 ? (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-foreground">Chọn kích cỡ</span>
                {sizeChartEntries.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => setSizeChartOpen(true)}
                    className="inline-flex min-h-11 cursor-pointer items-center gap-1 text-sm text-muted-foreground underline underline-offset-4 transition-colors hover:text-foreground"
                  >
                    <Ruler className="h-4 w-4" aria-hidden="true" />
                    <span>Hướng dẫn chọn size</span>
                  </button>
                ) : null}
              </div>

              <div
                className="flex flex-wrap gap-2.5"
                role="radiogroup"
                aria-label="Kích cỡ"
              >
                {sizeOptions.map((size) => {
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
                      className={`min-h-11 min-w-14 rounded-[6px] px-3 font-mono text-sm transition-colors ${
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
          ) : null}

          {/* Primary CTA (+ Virtual Try-On ONLY when supportsTryon === true) */}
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

            {canTryOn ? (
              <div className={`grid gap-3 ${showArButton ? 'grid-cols-2' : 'grid-cols-1'}`}>
                {showArButton ? (
                  <button
                    type="button"
                    onClick={() => setArConsentOpen(true)}
                    className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-[6px] border border-accent bg-surface px-4 py-2.5 text-sm font-medium text-accent transition-colors hover:bg-surface-subtle"
                  >
                    <Box className="h-4 w-4" aria-hidden="true" />
                    <span>Thử đồ AR</span>
                  </button>
                ) : null}

                <button
                  type="button"
                  onClick={() => setVtonModalOpen(true)}
                  className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-[6px] border border-border bg-surface px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-subtle"
                >
                  <Sparkles className="h-4 w-4 text-accent" aria-hidden="true" />
                  <span>Thử đồ AI (FASHN VTON v1.5)</span>
                </button>
              </div>
            ) : null}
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

      <PdpPairedProducts tenantSlug={store.slug} pairedProducts={product.pairedProducts} />

      {/* Mobile Sticky Bottom CTA above Bottom Nav */}
      <div className="fixed inset-x-0 bottom-14 z-20 border-t border-border bg-surface px-4 py-2.5 shadow-md md:hidden">
        <div className={`grid gap-2.5 ${canTryOn ? 'grid-cols-2' : 'grid-cols-1'}`}>
          {canTryOn ? (
            <Button
              variant="outline"
              onClick={() => (showArButton ? setArConsentOpen(true) : setVtonModalOpen(true))}
            >
              <span>{showArButton ? 'Thử AR / VTON' : 'Thử đồ AI'}</span>
            </Button>
          ) : null}
          <Button
            variant="primary"
            disabled={!activeVariant || activeVariant.availableQty <= 0}
            onClick={handleAddToCart}
          >
            <span>{addedFeedback ? 'Đã thêm ✓' : 'Thêm vào giỏ'}</span>
          </Button>
        </div>
      </div>

      <PdpSizeChartModal
        open={sizeChartOpen}
        onClose={() => setSizeChartOpen(false)}
        sizeChartEntries={sizeChartEntries}
      />

      {/* Consent 2 Modal (AR_CAMERA_LOCAL) — mounted only when product supports try-on */}
      {canTryOn && showArButton ? (
        <ArCameraConsentModal
          tenantSlug={store.slug}
          open={arConsentOpen}
          onClose={() => setArConsentOpen(false)}
          onGranted={() => {
            setArConsentOpen(false);
            router.push(`/s/${store.slug}/tryon/ar?product=${encodeURIComponent(product.slug)}`);
          }}
        />
      ) : null}

      {/* Consent 3 + Customer Auth Guard Modal for FASHN VTON v1.5 — mounted only when product supports try-on */}
      {canTryOn ? (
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
      ) : null}
    </div>
  );
}
