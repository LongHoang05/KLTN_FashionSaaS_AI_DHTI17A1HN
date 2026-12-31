'use client';

import {
  Download,
  ImagePlus,
  MoveHorizontal,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { VTON_AI_DISCLAIMER_LABEL } from '@/components/consent';
import { ProductArtwork } from '@/components/storefront/product-artwork';
import type { StorefrontProductSummary } from '@/lib/storefront-types';
import type { UploadedPortraitMeta } from './vton-upload-card';

export interface VtonCompareSliderProps {
  activeProduct: StorefrontProductSummary | null;
  activeColorHex: string;
  portrait: UploadedPortraitMeta | null;
  comparePercent: number;
  onCompareChange: (value: number) => void;
  onDeletePhoto: () => void;
  onAddToCart: () => void;
}

export function VtonCompareSlider({
  activeProduct,
  activeColorHex,
  portrait,
  comparePercent,
  onCompareChange,
  onDeletePhoto,
  onAddToCart,
}: VtonCompareSliderProps) {
  return (
    <section className="flex flex-col gap-4 lg:col-span-7">
      <div className="flex flex-col gap-4 rounded-lg border border-border bg-surface-subtle p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-semibold text-foreground">
            So sánh Trước / Sau (Before &amp; After)
          </span>
          <span className="font-mono text-xs tabular-nums text-muted-foreground">
            FASHN VTON v1.5 · Khung chờ worker GPU · TTL 24h
          </span>
        </div>

        {/* Split Comparison Frame */}
        <div className="relative mx-auto aspect-[3/4] max-h-[560px] w-full select-none overflow-hidden rounded-md border border-border bg-surface">
          {/* Right layer: AI Try-On placeholder */}
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-surface-subtle p-6 text-center">
            {activeProduct?.primaryImage ? (
              <div className="pointer-events-none absolute inset-0 opacity-20">
                <ProductArtwork
                  name={activeProduct.name}
                  garmentCategory={activeProduct.garmentCategory}
                  imageSrc={activeProduct.primaryImage}
                  colorHex={activeColorHex}
                />
              </div>
            ) : null}
            <div className="relative z-10 flex max-w-xs flex-col items-center gap-2 rounded-lg border border-dashed border-accent bg-surface/90 p-5">
              <Sparkles className="h-6 w-6 text-accent" aria-hidden="true" />
              <p className="text-sm font-semibold text-foreground">Khung chờ ảnh AI Try-On</p>
              <p className="text-xs text-muted-foreground">
                Kết quả mô phỏng từ FASHN VTON v1.5 sẽ hiển thị ở đây sau khi kết nối GPU worker.
              </p>
            </div>
          </div>

          {/* Left layer: Original Portrait */}
          <div
            className="absolute inset-y-0 left-0 overflow-hidden bg-surface"
            style={{ width: `${comparePercent}%` }}
          >
            <div className="relative flex h-full w-full items-center justify-center">
              {portrait ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={portrait.previewUrl}
                  alt="Ảnh gốc trước khi thử"
                  className="h-full w-full object-cover object-top"
                />
              ) : (
                <div className="flex flex-col items-center gap-2 p-6 text-center text-muted-foreground">
                  <ImagePlus className="h-6 w-6 opacity-60" aria-hidden="true" />
                  <span className="text-xs">Chưa có ảnh gốc</span>
                </div>
              )}
            </div>
          </div>

          {/* Divider Handle */}
          <div
            className="pointer-events-none absolute bottom-0 top-0 w-0.5 border-x border-border bg-surface"
            style={{ left: `${comparePercent}%` }}
          >
            <div className="absolute left-1/2 top-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-surface text-foreground">
              <MoveHorizontal className="h-4 w-4" aria-hidden="true" />
            </div>
          </div>

          <span className="pointer-events-none absolute left-3 top-3 rounded-sm bg-foreground/85 px-2.5 py-1 font-mono text-xs text-surface">
            Ảnh gốc
          </span>
          <span className="pointer-events-none absolute right-3 top-3 rounded-sm bg-accent px-2.5 py-1 font-mono text-xs text-accent-foreground">
            AI Try-On
          </span>

          <input
            type="range"
            min={10}
            max={90}
            value={comparePercent}
            onChange={(e) => onCompareChange(Number(e.target.value))}
            aria-label="Thanh trượt so sánh trước và sau"
            className="absolute inset-0 z-10 h-full w-full cursor-ew-resize opacity-0"
          />
        </div>

        {/* Mandatory Visible AI Disclaimer (Luật 134/2025/QH15) */}
        <div className="flex items-center gap-2.5 rounded-md border border-border bg-surface px-3.5 py-2.5">
          <ShieldCheck className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
          <p className="text-[13px] text-foreground">{VTON_AI_DISCLAIMER_LABEL}</p>
        </div>

        {/* Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="button"
            disabled={!portrait}
            onClick={onDeletePhoto}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-danger bg-surface px-4 py-2 text-[13px] font-medium text-danger transition-colors hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Xóa ảnh ngay</span>
          </button>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled
              title="Sẽ khả dụng sau khi tích hợp worker AI tạo ảnh kết quả"
              className="inline-flex min-h-[44px] cursor-not-allowed items-center gap-2 rounded-md border border-border bg-surface px-4 py-2 text-[13px] font-medium text-muted-foreground opacity-60"
            >
              <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Tải ảnh về</span>
            </button>
            <button
              type="button"
              disabled={!activeProduct}
              onClick={onAddToCart}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-primary px-5 py-2 text-[13px] font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              <ShoppingBag className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Thêm sản phẩm vào giỏ hàng</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
