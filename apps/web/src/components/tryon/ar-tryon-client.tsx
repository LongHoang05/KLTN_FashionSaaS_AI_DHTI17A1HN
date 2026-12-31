'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Check, Video, VideoOff } from 'lucide-react';
import { ArCameraConsentModal, CONSENT_2_AR_CAMERA } from '@/components/consent';
import { addToTenantCart } from '@/lib/cart-storage';
import { persistConsentToApi, readConsentRecord } from '@/lib/consent-storage';
import type {
  StoreConfig,
  StorefrontProductDetail,
  StorefrontProductSummary,
} from '@/lib/storefront-types';
import { ArSizeEstimatorSidebar } from './ar-size-estimator-sidebar';
import { ArSwatchSwitcher } from './ar-swatch-switcher';
import { ArViewport } from './ar-viewport';
import { TryonStudioHeader } from './tryon-studio-header';

type ArTransformMode = 'affine' | 'homog';
const SIZE_ORDER = ['S', 'M', 'L', 'XL', 'XXL'] as const;

function estimateSizeFromHeight(heightCm: number): string {
  if (!Number.isFinite(heightCm)) return 'M';
  if (heightCm < 162) return 'S';
  if (heightCm < 172) return 'M';
  if (heightCm < 180) return 'L';
  return 'XL';
}

export interface ArTryonClientProps {
  store: StoreConfig;
  initialProduct: StorefrontProductDetail | null;
  tryonProducts: StorefrontProductSummary[];
}

export function ArTryonClient({
  store,
  initialProduct,
  tryonProducts,
}: ArTryonClientProps) {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [activeSummarySlug, setActiveSummarySlug] = useState<string>(
    initialProduct?.slug ?? tryonProducts[0]?.slug ?? '',
  );
  const [arMode, setArMode] = useState<ArTransformMode>('affine');
  const [heightInput, setHeightInput] = useState<string>('168');
  const [selectedColorName, setSelectedColorName] = useState<string>(
    initialProduct?.colors[0]?.name ?? tryonProducts[0]?.colors[0]?.name ?? 'Mặc định',
  );

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [consentModalOpen, setConsentModalOpen] = useState(false);
  const [consentStatus, setConsentStatus] = useState<'UNKNOWN' | 'GRANTED' | 'DENIED'>('UNKNOWN');
  const [consentBusy, setConsentBusy] = useState(false);
  const [addedToCartToast, setAddedToCartToast] = useState<string | null>(null);

  const activeProduct: StorefrontProductSummary | null = useMemo(() => {
    if (initialProduct && initialProduct.slug === activeSummarySlug) return initialProduct;
    return (
      tryonProducts.find((item) => item.slug === activeSummarySlug) ??
      initialProduct ??
      tryonProducts[0] ??
      null
    );
  }, [activeSummarySlug, initialProduct, tryonProducts]);

  const swatches = useMemo(() => {
    if (activeProduct && activeProduct.colors.length > 0) return activeProduct.colors;
    return [{ name: 'Trắng ngà', hex: '#F8FAFC' }];
  }, [activeProduct]);

  useEffect(() => {
    const firstColor = swatches[0]?.name ?? 'Mặc định';
    if (!swatches.some((sw) => sw.name === selectedColorName)) {
      setSelectedColorName(firstColor);
    }
  }, [swatches, selectedColorName]);

  useEffect(() => {
    const record = readConsentRecord(store.slug, CONSENT_2_AR_CAMERA.type);
    if (record?.action === 'GRANTED') setConsentStatus('GRANTED');
    else if (record?.action === 'DENIED' || record?.action === 'REVOKED') {
      setConsentStatus('DENIED');
    }
  }, [store.slug]);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraActive(false);
    setCameraStarting(false);
  }, []);

  useEffect(() => () => stopCamera(), [stopCamera]);

  const startCamera = useCallback(async () => {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Trình duyệt hiện tại không hỗ trợ truy cập camera cục bộ (getUserMedia).');
      return;
    }
    setCameraStarting(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }
      setCameraActive(true);
    } catch {
      setCameraError(
        'Không thể bật webcam. Vui lòng cấp quyền camera trên trình duyệt hoặc kiểm tra thiết bị.',
      );
      stopCamera();
    } finally {
      setCameraStarting(false);
    }
  }, [stopCamera]);

  useEffect(() => {
    if (cameraActive && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
    }
  }, [cameraActive]);

  const handleRequestCamera = () => {
    if (consentStatus === 'GRANTED') {
      void startCamera();
      return;
    }
    setConsentModalOpen(true);
  };

  const handleConsentBannerAction = async (action: 'GRANTED' | 'DENIED') => {
    setConsentBusy(true);
    await persistConsentToApi(
      store.slug,
      CONSENT_2_AR_CAMERA.type,
      action,
      CONSENT_2_AR_CAMERA.policyVersion,
    );
    setConsentStatus(action);
    setConsentBusy(false);
    if (action === 'GRANTED') await startCamera();
    else stopCamera();
  };

  const handleExitAndStop = () => {
    stopCamera();
    router.push(
      activeProduct
        ? `/s/${store.slug}/products/${encodeURIComponent(activeProduct.slug)}`
        : `/s/${store.slug}/products`,
    );
  };

  const heightNumber = Number.parseInt(heightInput, 10);
  const suggestedSize = useMemo(() => {
    const raw = estimateSizeFromHeight(Number.isFinite(heightNumber) ? heightNumber : 168);
    if (activeProduct && activeProduct.sizes.length > 0) {
      if (activeProduct.sizes.includes(raw)) return raw;
      return SIZE_ORDER.find((sz) => activeProduct.sizes.includes(sz)) ?? activeProduct.sizes[0];
    }
    return raw;
  }, [activeProduct, heightNumber]);

  const activeColorHex = useMemo(
    () => swatches.find((sw) => sw.name === selectedColorName)?.hex ?? '#0F766E',
    [selectedColorName, swatches],
  );

  const activeModeLabel = arMode === 'affine' ? 'Affine 3đ' : 'Homog. 4đ';

  const activeSku = useMemo(() => {
    if (initialProduct && activeProduct?.slug === initialProduct.slug) {
      const matched = initialProduct.variants.find(
        (v) => v.colorName === selectedColorName && v.size === suggestedSize,
      );
      return matched?.sku ?? initialProduct.variants[0]?.sku ?? initialProduct.slug.toUpperCase();
    }
    return activeProduct?.slug.toUpperCase() ?? 'AR-STUDIO';
  }, [activeProduct, initialProduct, selectedColorName, suggestedSize]);

  const handleAddSuggestedToCart = () => {
    if (!activeProduct) return;
    const detailMatch =
      initialProduct && initialProduct.slug === activeProduct.slug ? initialProduct : null;
    const matchedVariant =
      detailMatch?.variants.find(
        (v) => v.colorName === selectedColorName && v.size === suggestedSize,
      ) ??
      detailMatch?.variants.find((v) => v.size === suggestedSize) ??
      detailMatch?.variants[0] ??
      null;

    addToTenantCart(store.slug, {
      variantId: matchedVariant?.id ?? `${activeProduct.id}-${suggestedSize}`,
      productId: activeProduct.id,
      productSlug: activeProduct.slug,
      productName: activeProduct.name,
      sku: matchedVariant?.sku ?? activeSku,
      colorName: matchedVariant?.colorName ?? selectedColorName,
      colorHex: matchedVariant?.colorHex ?? activeColorHex,
      size: matchedVariant?.size ?? suggestedSize,
      priceVnd: matchedVariant?.priceVnd ?? activeProduct.minPriceVnd,
      qty: 1,
      maxQty: Math.max(1, matchedVariant?.availableQty ?? activeProduct.totalAvailableQty ?? 10),
      thumbnailUrl: activeProduct.primaryImage,
    });
    setAddedToCartToast(`Đã thêm ${activeProduct.name} (Size ${suggestedSize}) vào giỏ hàng.`);
    window.setTimeout(() => setAddedToCartToast(null), 3500);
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

  return (
    <div className="mx-auto w-full max-w-[1280px] px-4 py-6 sm:px-8 sm:py-8">
      <div className="mb-6">
        <TryonStudioHeader
          storeName={store.name}
          backHref={backHref}
          activeMode="ar"
          arHref={arHref}
          vtonHref={vtonHref}
          statusBadgeLabel="100% cục bộ · MediaPipe Pose"
        />
      </div>

      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-3">
        <div className="space-y-1">
          <h1 className="font-heading text-2xl font-semibold text-foreground">
            Phòng thử đồ nhanh AR (Webcam)
          </h1>
          <p className="text-sm text-muted-foreground">
            {activeProduct ? `${activeProduct.name} · ` : ''}
            Đặt vai và hông trong khung hình để ước lượng dáng áo trực tiếp.
          </p>
        </div>
        <span className="font-mono text-xs text-muted-foreground">SKU: {activeSku}</span>
      </div>

      <section
        aria-label="Thông số camera và chế độ AR"
        className="mb-6 grid grid-cols-1 items-stretch gap-4 md:grid-cols-12"
      >
        <div
          className={`flex min-h-[44px] items-center justify-center gap-2 rounded-md border px-4 py-2 font-mono text-xs tabular-nums md:col-span-4 ${
            cameraActive
              ? 'border-accent bg-surface-subtle text-accent'
              : 'border-border bg-surface-subtle text-muted-foreground'
          }`}
        >
          <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            {cameraStarting
              ? 'Đang khởi động webcam...'
              : cameraActive
                ? 'Webcam đang bật • Chờ tích hợp AI Pose'
                : 'Chưa bật webcam • Chế độ khung chờ'}
          </span>
        </div>

        <div className="flex min-h-[44px] items-center justify-center gap-2 rounded-md border border-border bg-surface px-4 py-2 md:col-span-5">
          <span className="text-sm text-muted-foreground">Chế độ:</span>
          <div role="group" aria-label="Chọn thuật toán biến đổi AR" className="inline-flex items-center gap-1">
            {(['affine', 'homog'] as const).map((mode, idx) => (
              <span key={mode} className="inline-flex items-center gap-1">
                {idx === 1 && <span className="text-border" aria-hidden="true">|</span>}
                <button
                  type="button"
                  aria-pressed={arMode === mode}
                  onClick={() => setArMode(mode)}
                  className={`rounded-sm px-3 py-1 font-mono text-xs font-medium transition-colors ${
                    arMode === mode
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-surface text-foreground hover:bg-surface-subtle'
                  }`}
                >
                  {mode === 'affine' ? 'Affine 3đ' : 'Homog. 4đ'}
                </button>
              </span>
            ))}
          </div>
        </div>

        <div className="flex md:col-span-3">
          <button
            type="button"
            onClick={handleExitAndStop}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md border border-danger bg-surface px-4 py-2 text-sm font-medium text-danger transition-colors hover:bg-surface-subtle"
          >
            <VideoOff className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Thoát &amp; Tắt cam</span>
          </button>
        </div>
      </section>

      {cameraError && (
        <div role="alert" className="mb-6 flex items-center gap-2 rounded-md border border-danger bg-surface px-4 py-3 text-sm text-danger">
          <VideoOff className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{cameraError}</span>
        </div>
      )}

      {addedToCartToast && (
        <div role="status" className="mb-6 flex items-center gap-2 rounded-md border border-accent bg-surface-subtle px-4 py-3 text-sm text-accent">
          <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{addedToCartToast}</span>
        </div>
      )}

      <section className="mb-6 grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
        <ArViewport
          videoRef={videoRef}
          activeProduct={activeProduct}
          activeColorHex={activeColorHex}
          selectedColorName={selectedColorName}
          activeModeLabel={activeModeLabel}
          cameraActive={cameraActive}
          cameraStarting={cameraStarting}
          onRequestCamera={handleRequestCamera}
        />
        <ArSizeEstimatorSidebar
          activeProduct={activeProduct}
          activeColorHex={activeColorHex}
          selectedColorName={selectedColorName}
          heightInput={heightInput}
          onHeightChange={setHeightInput}
          suggestedSize={suggestedSize}
          vtonHref={vtonHref}
          onAddSuggestedToCart={handleAddSuggestedToCart}
        />
      </section>

      <ArSwatchSwitcher
        swatches={swatches}
        selectedColorName={selectedColorName}
        onSelectColor={setSelectedColorName}
        tryonProducts={tryonProducts}
        activeProductSlug={activeProduct?.slug ?? null}
        onSelectProduct={setActiveSummarySlug}
      />

      <section
        aria-label="Quyền truy cập Camera"
        className="flex flex-col justify-between gap-4 rounded-lg border border-accent bg-surface-subtle px-6 py-4 md:flex-row md:items-center"
      >
        <div className="flex items-start gap-3 md:items-center">
          <Video className="mt-0.5 h-5 w-5 shrink-0 text-accent md:mt-0" aria-hidden="true" />
          <p className="text-sm text-foreground">
            <span className="font-medium">CONSENT 2 (Trước khi bật camera):</span>{' '}
            {CONSENT_2_AR_CAMERA.body}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          {consentStatus === 'GRANTED' && (
            <span className="rounded-sm border border-accent bg-surface px-2.5 py-1 font-mono text-[11px] text-accent">
              Đã đồng ý
            </span>
          )}
          {consentStatus === 'DENIED' && (
            <span className="rounded-sm border border-border bg-surface px-2.5 py-1 font-mono text-[11px] text-muted-foreground">
              Đã từ chối
            </span>
          )}
          <button
            type="button"
            disabled={consentBusy}
            onClick={() => void handleConsentBannerAction('DENIED')}
            className="min-h-[44px] rounded-md border border-border bg-surface px-4 py-2 text-sm text-foreground transition-colors hover:bg-surface-subtle disabled:opacity-60"
          >
            Không bật camera
          </button>
          <button
            type="button"
            disabled={consentBusy}
            onClick={() => void handleConsentBannerAction('GRANTED')}
            className="min-h-[44px] rounded-md bg-accent px-4 py-2 text-sm font-medium text-accent-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            Đồng ý bật Camera
          </button>
        </div>
      </section>

      <ArCameraConsentModal
        tenantSlug={store.slug}
        open={consentModalOpen}
        onClose={() => setConsentModalOpen(false)}
        onGranted={() => {
          setConsentStatus('GRANTED');
          setConsentModalOpen(false);
          void startCamera();
        }}
        onDenied={() => {
          setConsentStatus('DENIED');
          stopCamera();
        }}
      />
    </div>
  );
}
