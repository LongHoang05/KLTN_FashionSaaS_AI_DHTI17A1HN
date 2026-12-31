'use client';

import type { RefObject } from 'react';
import { ShieldCheck, Shirt, UserRound, Video } from 'lucide-react';
import { ProductArtwork } from '@/components/storefront/product-artwork';
import type { StorefrontProductSummary } from '@/lib/storefront-types';

export interface ArViewportProps {
  videoRef: RefObject<HTMLVideoElement | null>;
  activeProduct: StorefrontProductSummary | null;
  activeColorHex: string;
  selectedColorName: string;
  activeModeLabel: string;
  cameraActive: boolean;
  cameraStarting: boolean;
  onRequestCamera: () => void;
}

export function ArViewport({
  videoRef,
  activeProduct,
  activeColorHex,
  selectedColorName,
  activeModeLabel,
  cameraActive,
  cameraStarting,
  onRequestCamera,
}: ArViewportProps) {
  return (
    <div className="relative flex min-h-[500px] flex-col justify-between overflow-hidden rounded-lg border border-border bg-surface-subtle p-6 lg:col-span-8">
      {/* Live mirrored webcam video when active */}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        className={`pointer-events-none absolute inset-0 h-full w-full -scale-x-100 object-cover transition-opacity duration-200 ${
          cameraActive ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Subtle garment artwork backdrop while camera is off */}
      {!cameraActive && activeProduct && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-15">
          <div className="relative h-full w-full max-w-md">
            <ProductArtwork
              name={activeProduct.name}
              garmentCategory={activeProduct.garmentCategory}
              imageSrc={activeProduct.primaryImage}
              colorHex={activeColorHex}
            />
          </div>
        </div>
      )}

      {/* Top status badges inside viewport */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-sm border border-border bg-surface/90 px-2.5 py-1 font-mono text-[11px] text-foreground">
          <span
            className={`h-2 w-2 rounded-full ${cameraActive ? 'bg-accent' : 'bg-muted-foreground'}`}
            aria-hidden="true"
          />
          {cameraActive ? 'LIVE LOCAL STREAM' : 'KHUNG CHỜ AR'}
        </span>

        <span className="inline-flex items-center gap-1.5 rounded-sm border border-accent bg-surface/90 px-2.5 py-1 font-mono text-[11px] text-accent">
          AI MediaPipe Pose · Sẵn sàng tích hợp
        </span>
      </div>

      {/* Center Pose & AR Garment Mesh Guide */}
      <div className="relative z-10 flex flex-1 flex-col items-center justify-center gap-5 py-6">
        <div
          className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-accent bg-surface/90"
          aria-hidden="true"
        >
          <UserRound className="h-7 w-7 text-accent" />
        </div>

        <div className="relative flex w-full max-w-sm flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-accent bg-surface/85 px-8 py-10 text-center">
          <span className="absolute -left-2 -top-2 rounded-sm bg-accent px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-accent-foreground">
            11
          </span>
          <span className="absolute -right-2 -top-2 rounded-sm bg-accent px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-accent-foreground">
            12
          </span>
          <span className="absolute -bottom-2 -left-2 rounded-sm bg-accent px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-accent-foreground">
            23
          </span>
          <span className="absolute -bottom-2 -right-2 rounded-sm bg-accent px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-accent-foreground">
            24
          </span>

          <Shirt className="h-7 w-7 text-accent" aria-hidden="true" />
          <p className="text-sm font-semibold text-foreground">
            Áo AR uốn theo vai (11,12) - hông (23,24)
          </p>
          <p className="font-mono text-xs text-accent">
            Mẫu đang thử: {selectedColorName} · {activeModeLabel}
          </p>
          <p className="text-[11px] text-muted-foreground">
            Lớp phủ vải thật sẽ bám theo landmark khi module AI MediaPipe được gắn vào.
          </p>

          {!cameraActive && (
            <button
              type="button"
              disabled={cameraStarting}
              onClick={onRequestCamera}
              className="mt-2 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md bg-accent px-4 py-2 text-sm font-medium text-accent-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              <Video className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{cameraStarting ? 'Đang mở camera...' : 'Bật Camera thử đồ'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Bottom Local Privacy Notice Bar */}
      <div className="relative z-10 flex w-full items-center justify-center gap-2 rounded-md border border-warning bg-surface/95 px-4 py-3 text-center">
        <ShieldCheck className="h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
        <span className="font-mono text-xs text-foreground">
          Không gửi video thô lên server • MediaPipe Pose cục bộ
        </span>
      </div>
    </div>
  );
}
