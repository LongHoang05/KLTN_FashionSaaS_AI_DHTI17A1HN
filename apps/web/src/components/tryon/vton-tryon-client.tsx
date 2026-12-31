'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Info, Sparkles } from 'lucide-react';
import { CONSENT_3_VTON_PHOTO } from '@/components/consent';
import { addToTenantCart } from '@/lib/cart-storage';
import { persistConsentToApi } from '@/lib/consent-storage';
import type {
  StoreConfig,
  StorefrontProductDetail,
  StorefrontProductSummary,
} from '@/lib/storefront-types';
import { TryonStudioHeader } from './tryon-studio-header';
import { VtonCompareSlider } from './vton-compare-slider';
import { VtonGarmentSelector } from './vton-garment-selector';
import { VtonSessionHistory } from './vton-session-history';
import { type UploadedPortraitMeta, VtonUploadCard } from './vton-upload-card';

export interface VtonTryonClientProps {
  store: StoreConfig;
  initialProduct: StorefrontProductDetail | null;
  tryonProducts: StorefrontProductSummary[];
}

export function VtonTryonClient({
  store,
  initialProduct,
  tryonProducts,
}: VtonTryonClientProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [activeSlug, setActiveSlug] = useState<string>(
    initialProduct?.slug ?? tryonProducts[0]?.slug ?? '',
  );
  const [selectedColorName, setSelectedColorName] = useState<string>(
    initialProduct?.colors[0]?.name ?? tryonProducts[0]?.colors[0]?.name ?? 'Mặc định',
  );
  const [selectedSize, setSelectedSize] = useState<string>(
    initialProduct?.sizes[0] ?? tryonProducts[0]?.sizes[0] ?? 'M',
  );
  const [portrait, setPortrait] = useState<UploadedPortraitMeta | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // INVARIANT: Consent 3 checkbox MUST NEVER be pre-checked.
  const [consentChecked, setConsentChecked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    kind: 'info' | 'success';
    text: string;
  } | null>(null);
  const [comparePercent, setComparePercent] = useState<number>(50);

  const activeProduct: StorefrontProductSummary | null = useMemo(() => {
    if (initialProduct && initialProduct.slug === activeSlug) return initialProduct;
    return (
      tryonProducts.find((item) => item.slug === activeSlug) ??
      initialProduct ??
      tryonProducts[0] ??
      null
    );
  }, [activeSlug, initialProduct, tryonProducts]);

  const colorOptions = useMemo(() => {
    if (activeProduct && activeProduct.colors.length > 0) return activeProduct.colors;
    return [{ name: 'Mặc định', hex: '#E2E8F0' }];
  }, [activeProduct]);

  const sizeOptions = useMemo(() => {
    if (activeProduct && activeProduct.sizes.length > 0) return activeProduct.sizes;
    return ['S', 'M', 'L', 'XL'];
  }, [activeProduct]);

  useEffect(() => {
    if (!colorOptions.some((c) => c.name === selectedColorName)) {
      setSelectedColorName(colorOptions[0].name);
    }
  }, [colorOptions, selectedColorName]);

  useEffect(() => {
    if (!sizeOptions.includes(selectedSize)) {
      setSelectedSize(sizeOptions[0]);
    }
  }, [sizeOptions, selectedSize]);

  useEffect(() => {
    return () => {
      if (portrait?.previewUrl) URL.revokeObjectURL(portrait.previewUrl);
    };
  }, [portrait]);

  const activeColorHex = useMemo(
    () => colorOptions.find((c) => c.name === selectedColorName)?.hex ?? '#E2E8F0',
    [colorOptions, selectedColorName],
  );

  const activeVariant = useMemo(() => {
    if (initialProduct && activeProduct?.slug === initialProduct.slug) {
      return (
        initialProduct.variants.find(
          (v) => v.colorName === selectedColorName && v.size === selectedSize,
        ) ??
        initialProduct.variants.find((v) => v.size === selectedSize) ??
        initialProduct.variants[0] ??
        null
      );
    }
    return null;
  }, [activeProduct, initialProduct, selectedColorName, selectedSize]);

  const activeSku = activeVariant?.sku ?? activeProduct?.slug.toUpperCase() ?? 'VTON-STUDIO';
  const activePrice = activeVariant?.priceVnd ?? activeProduct?.minPriceVnd ?? 0;

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setStatusMessage(null);

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setUploadError('Chỉ hỗ trợ ảnh định dạng JPG, PNG hoặc WebP.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setUploadError('Dung lượng ảnh tối đa là 10 MB.');
      return;
    }
    if (portrait?.previewUrl) URL.revokeObjectURL(portrait.previewUrl);

    const previewUrl = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () =>
      setPortrait({
        previewUrl,
        fileName: file.name,
        sizeBytes: file.size,
        width: img.naturalWidth,
        height: img.naturalHeight,
      });
    img.onerror = () => {
      URL.revokeObjectURL(previewUrl);
      setUploadError('Không đọc được tệp ảnh này. Vui lòng chọn ảnh khác.');
    };
    img.src = previewUrl;
    event.target.value = '';
  };

  const handleDeletePhotoNow = () => {
    if (portrait?.previewUrl) URL.revokeObjectURL(portrait.previewUrl);
    setPortrait(null);
    setUploadError(null);
    setStatusMessage({
      kind: 'info',
      text: 'Đã xóa ảnh chân dung khỏi bộ nhớ trình duyệt.',
    });
  };

  const handleSubmitVton = async () => {
    if (!consentChecked || !portrait || !activeProduct) return;
    setSubmitting(true);
    await persistConsentToApi(
      store.slug,
      CONSENT_3_VTON_PHOTO.type,
      'GRANTED',
      CONSENT_3_VTON_PHOTO.policyVersion,
    );
    setSubmitting(false);
    setStatusMessage({
      kind: 'info',
      text: 'Đã ghi nhận đồng ý Consent 3. Khung giao diện SCR-10 đã sẵn sàng — GPU worker FASHN VTON v1.5 sẽ được kết nối ở bước tích hợp AI.',
    });
  };

  const handleAddToCart = () => {
    if (!activeProduct) return;
    addToTenantCart(store.slug, {
      variantId: activeVariant?.id ?? `${activeProduct.id}-${selectedSize}`,
      productId: activeProduct.id,
      productSlug: activeProduct.slug,
      productName: activeProduct.name,
      sku: activeSku,
      colorName: activeVariant?.colorName ?? selectedColorName,
      colorHex: activeVariant?.colorHex ?? activeColorHex,
      size: activeVariant?.size ?? selectedSize,
      priceVnd: activePrice,
      qty: 1,
      maxQty: Math.max(1, activeVariant?.availableQty ?? activeProduct.totalAvailableQty ?? 10),
      thumbnailUrl: activeProduct.primaryImage,
    });
    setStatusMessage({
      kind: 'success',
      text: `Đã thêm ${activeProduct.name} (${selectedColorName} · Size ${selectedSize}) vào giỏ hàng.`,
    });
  };

  const backHref = activeProduct
    ? `/s/${store.slug}/products/${encodeURIComponent(activeProduct.slug)}`
    : `/s/${store.slug}/products`;
  const arHref = activeProduct
    ? `/s/${store.slug}/tryon/ar?product=${encodeURIComponent(activeProduct.slug)}`
    : `/s/${store.slug}/tryon/ar`;
  const vtonHref = activeProduct
    ? `/s/${store.slug}/tryon/vton?product=${encodeURIComponent(activeProduct.slug)}`
    : `/s/${store.slug}/tryon/vton`;

  const canSubmit = consentChecked && Boolean(portrait) && Boolean(activeProduct) && !submitting;

  return (
    <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-8 px-4 py-6 sm:px-8 sm:py-8">
      <TryonStudioHeader
        storeName={store.name}
        backHref={backHref}
        activeMode="vton"
        arHref={arHref}
        vtonHref={vtonHref}
        statusBadgeLabel="FASHN VTON v1.5 · Tự host"
      />

      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
        <section className="flex flex-col gap-5 lg:col-span-5">
          <div>
            <h1 className="mb-1 font-heading text-2xl font-semibold text-foreground">
              Phòng thử đồ AI nét cao
            </h1>
            <p className="text-[13px] text-muted-foreground">
              Tải lên 01 ảnh toàn thân để mô phỏng phom dáng thực tế · Chỉ áp dụng quần áo.
            </p>
          </div>

          <VtonUploadCard
            fileInputRef={fileInputRef}
            portrait={portrait}
            uploadError={uploadError}
            onFileChange={handleFileChange}
          />

          <VtonGarmentSelector
            activeProduct={activeProduct}
            activeSku={activeSku}
            activePrice={activePrice}
            activeColorHex={activeColorHex}
            colorOptions={colorOptions}
            sizeOptions={sizeOptions}
            selectedColorName={selectedColorName}
            selectedSize={selectedSize}
            tryonProducts={tryonProducts}
            onSelectColor={setSelectedColorName}
            onSelectSize={setSelectedSize}
            onSelectProduct={setActiveSlug}
          />

          <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border bg-surface-subtle p-4">
            <input
              type="checkbox"
              checked={consentChecked}
              onChange={(e) => setConsentChecked(e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded-sm border-border accent-primary"
            />
            <span className="text-[13px] leading-relaxed text-foreground">
              {CONSENT_3_VTON_PHOTO.label}
            </span>
          </label>

          <button
            type="button"
            disabled={!canSubmit}
            onClick={() => void handleSubmitVton()}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-primary px-6 py-3 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{submitting ? 'Đang gửi yêu cầu...' : 'Tạo ảnh thử đồ AI nét cao'}</span>
          </button>

          {statusMessage && (
            <div
              role="status"
              className={`flex items-start gap-2 rounded-md border px-3.5 py-2.5 text-xs ${
                statusMessage.kind === 'success'
                  ? 'border-accent bg-surface-subtle text-accent'
                  : 'border-border bg-surface-subtle text-foreground'
              }`}
            >
              {statusMessage.kind === 'success' ? (
                <Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
              )}
              <span>{statusMessage.text}</span>
            </div>
          )}
        </section>

        <VtonCompareSlider
          activeProduct={activeProduct}
          activeColorHex={activeColorHex}
          portrait={portrait}
          comparePercent={comparePercent}
          onCompareChange={setComparePercent}
          onDeletePhoto={handleDeletePhotoNow}
          onAddToCart={handleAddToCart}
        />
      </div>

      <VtonSessionHistory />
    </div>
  );
}
