'use client';

import { useState } from 'react';
import Image from 'next/image';
import { ImageOff } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ProductArtworkProps {
  name: string;
  garmentCategory?: 'TOP' | 'BOTTOM' | 'ONE_PIECE' | 'OTHER';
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
 * Editorial lookbook photography renderer.
 * Displays real storefront / RustFS photography and degrades cleanly to a
 * neutral minimalist placeholder if an image is missing or fails to load.
 */
export function ProductArtwork({
  name,
  imageSrc,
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

  return (
    <div
      role="img"
      aria-label={name}
      className={cn(
        'flex h-full w-full flex-col items-center justify-center gap-2 bg-surface-subtle p-6 text-center text-muted-foreground',
        className,
      )}
    >
      <ImageOff className="h-6 w-6 opacity-50" aria-hidden="true" />
      <span className="line-clamp-2 text-xs">{name}</span>
    </div>
  );
}
