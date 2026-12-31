'use client';

import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export interface TryonStudioHeaderProps {
  storeName: string;
  backHref: string;
  activeMode: 'ar' | 'vton';
  arHref: string;
  vtonHref: string;
  statusBadgeLabel: string;
}

export function TryonStudioHeader({
  storeName,
  backHref,
  activeMode,
  arHref,
  vtonHref,
  statusBadgeLabel,
}: TryonStudioHeaderProps) {
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-3 md:flex-row md:items-center md:justify-between">
      <div className="flex items-center gap-3">
        <Link
          href={backHref}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md px-2 text-sm text-muted-foreground transition-colors hover:bg-surface-subtle hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Quay lại sản phẩm</span>
        </Link>
        <span className="hidden h-5 w-px bg-border sm:block" aria-hidden="true" />
        <span className="hidden font-heading text-sm font-semibold uppercase tracking-wide text-foreground sm:inline">
          {storeName}
        </span>
      </div>

      {/* Mode Switcher */}
      <div className="inline-flex w-full items-center rounded-md border border-border bg-surface-subtle p-1 md:w-auto">
        {activeMode === 'ar' ? (
          <button
            type="button"
            aria-pressed="true"
            className="flex-1 whitespace-nowrap rounded-sm border border-border bg-surface px-3 py-1.5 text-[13px] font-semibold text-accent md:flex-none"
          >
            Thử đồ nhanh AR (Webcam)
          </button>
        ) : (
          <Link
            href={arHref}
            className="flex-1 whitespace-nowrap rounded-sm px-3 py-1.5 text-center text-[13px] font-medium text-muted-foreground transition-colors hover:text-foreground md:flex-none"
          >
            Thử đồ nhanh AR (Webcam)
          </Link>
        )}

        {activeMode === 'vton' ? (
          <button
            type="button"
            aria-pressed="true"
            className="flex-1 whitespace-nowrap rounded-sm border border-border bg-surface px-3 py-1.5 text-[13px] font-semibold text-accent md:flex-none"
          >
            Thử đồ AI nét cao (VTON)
          </button>
        ) : (
          <Link
            href={vtonHref}
            className="flex-1 whitespace-nowrap rounded-sm px-3 py-1.5 text-center text-[13px] font-medium text-muted-foreground transition-colors hover:text-foreground md:flex-none"
          >
            Thử đồ AI nét cao (VTON)
          </Link>
        )}
      </div>

      {/* Status Badge */}
      <div className="inline-flex shrink-0 items-center justify-center gap-2 rounded-sm border border-border bg-surface-subtle px-3 py-1.5 font-mono text-xs text-foreground">
        <span className="h-2 w-2 rounded-full bg-accent" aria-hidden="true" />
        <span>{statusBadgeLabel}</span>
      </div>
    </div>
  );
}
