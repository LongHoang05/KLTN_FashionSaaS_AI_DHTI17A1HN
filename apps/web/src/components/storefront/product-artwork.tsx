'use client';

import { useState } from 'react';
import Image from 'next/image';
import { cn } from '@/lib/utils';

export interface ProductArtworkProps {
  name: string;
  garmentCategory: 'TOP' | 'BOTTOM' | 'ONE_PIECE' | 'OTHER';
  imageSrc?: string | null;
  colorHex?: string | null;
  subCategory?: string;
  priority?: boolean;
  className?: string;
}

export function resolveExternalImageSrc(src: string | null | undefined): string | null {
  if (!src) return null;
  if (src.startsWith('http://') || src.startsWith('https://') || src.startsWith('/images/')) {
    return src;
  }
  return null;
}

/**
 * Editorial lookbook photography renderer:
 * - Renders real photography when an external/RustFS URL is available.
 * - Falls back cleanly to a high-craft studio garment illustration (zero 404 / broken icons).
 */
export function ProductArtwork({
  name,
  garmentCategory,
  imageSrc,
  colorHex,
  subCategory,
  priority = false,
  className,
}: ProductArtworkProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const resolvedSrc = resolveExternalImageSrc(imageSrc);

  if (resolvedSrc && !imgFailed) {
    return (
      <div className={cn('relative h-full w-full overflow-hidden bg-surface-subtle', className)}>
        <Image
          src={resolvedSrc}
          alt={name}
          fill
          priority={priority}
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
          className="object-cover object-center"
          onError={() => setImgFailed(true)}
        />
      </div>
    );
  }

  const fillHex = colorHex && /^#[0-9a-fA-F]{6}$/.test(colorHex) ? colorHex : '#E8E2D5';
  const isHoodie = subCategory === 'hoodie';
  const isDarkGarment =
    fillHex.toLowerCase() === '#18181b' ||
    fillHex.toLowerCase() === '#1a202c' ||
    fillHex.toLowerCase() === '#111827';

  return (
    <div
      role="img"
      aria-label={name}
      className={cn(
        'relative flex h-full w-full items-center justify-center overflow-hidden bg-surface-subtle p-6',
        className,
      )}
    >
      {/* Subtle architectural editorial backdrop frame */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-4 rounded-sm border border-border/60"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-border/25 to-transparent"
      />

      <svg
        viewBox="0 0 220 280"
        className="relative z-10 h-full w-full max-h-[84%] max-w-[84%]"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Soft studio floor shadow */}
        <ellipse cx="110" cy="252" rx="58" ry="8" fill="currentColor" fillOpacity="0.08" />

        {garmentCategory === 'BOTTOM' ? (
          <g>
            <path
              d="M60 36 H160 L170 242 H124 L110 124 L96 242 H50 L60 36 Z"
              fill={fillHex}
              stroke={isDarkGarment ? '#6B7280' : '#475569'}
              strokeOpacity="0.45"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <line
              x1="60"
              y1="56"
              x2="160"
              y2="56"
              stroke={isDarkGarment ? '#9CA3AF' : '#64748B'}
              strokeOpacity="0.35"
              strokeWidth="2"
            />
            <line
              x1="110"
              y1="36"
              x2="110"
              y2="92"
              stroke={isDarkGarment ? '#9CA3AF' : '#64748B'}
              strokeOpacity="0.3"
              strokeWidth="2"
            />
            {/* Tailored crease lines / cargo pockets */}
            <line
              x1="82"
              y1="72"
              x2="74"
              y2="230"
              stroke={isDarkGarment ? '#9CA3AF' : '#475569'}
              strokeOpacity="0.18"
              strokeWidth="1.5"
            />
            <line
              x1="138"
              y1="72"
              x2="146"
              y2="230"
              stroke={isDarkGarment ? '#9CA3AF' : '#475569'}
              strokeOpacity="0.18"
              strokeWidth="1.5"
            />
          </g>
        ) : isHoodie ? (
          <g>
            <path
              d="M72 52 C80 26 140 26 148 52 L196 86 L180 132 L160 118 L160 236 H60 L60 118 L40 132 L24 86 L72 52 Z"
              fill={fillHex}
              stroke={isDarkGarment ? '#6B7280' : '#475569'}
              strokeOpacity="0.55"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <path
              d="M82 54 C94 74 126 74 138 54"
              stroke={isDarkGarment ? '#9CA3AF' : '#64748B'}
              strokeOpacity="0.45"
              strokeWidth="2.5"
            />
            <line
              x1="100"
              y1="68"
              x2="100"
              y2="110"
              stroke={isDarkGarment ? '#D1D5DB' : '#64748B'}
              strokeOpacity="0.45"
              strokeWidth="2"
            />
            <line
              x1="120"
              y1="68"
              x2="120"
              y2="110"
              stroke={isDarkGarment ? '#D1D5DB' : '#64748B'}
              strokeOpacity="0.45"
              strokeWidth="2"
            />
            <rect
              x="76"
              y="158"
              width="68"
              height="44"
              rx="8"
              stroke={isDarkGarment ? '#9CA3AF' : '#64748B'}
              strokeOpacity="0.35"
              strokeWidth="2"
            />
          </g>
        ) : (
          <g>
            <path
              d="M78 40 L110 58 L142 40 L192 78 L174 124 L154 112 L154 238 H66 L66 112 L46 124 L28 78 L78 40 Z"
              fill={fillHex}
              stroke="#475569"
              strokeOpacity="0.4"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            {/* Collar */}
            <path
              d="M78 40 L98 66 L110 58 L122 66 L142 40"
              stroke="#475569"
              strokeOpacity="0.4"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            {/* Button placket */}
            <line
              x1="110"
              y1="58"
              x2="110"
              y2="238"
              stroke="#475569"
              strokeOpacity="0.28"
              strokeWidth="1.75"
            />
            <circle cx="110" cy="92" r="2.5" fill="#475569" fillOpacity="0.4" />
            <circle cx="110" cy="126" r="2.5" fill="#475569" fillOpacity="0.4" />
            <circle cx="110" cy="160" r="2.5" fill="#475569" fillOpacity="0.4" />
            <circle cx="110" cy="194" r="2.5" fill="#475569" fillOpacity="0.4" />
          </g>
        )}
      </svg>
    </div>
  );
}
