import type { ReactNode } from 'react';
import { AlertTriangle, Inbox, ShieldAlert } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Card } from './card';
import { Skeleton } from './skeleton';

export function EmptyState({
  title,
  description,
  action,
  className,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <Card className={cn('flex flex-col items-center justify-center p-8 text-center', className)}>
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-subtle text-muted-foreground">
        <Inbox className="h-6 w-6" />
      </div>
      <h3 className="mt-4 text-base font-semibold text-foreground">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm text-muted-foreground leading-relaxed">{description}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </Card>
  );
}

export function ErrorFallbackState({
  code,
  title,
  description,
  action,
  className,
}: {
  code?: string;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <Card
      role="alert"
      className={cn(
        'flex flex-col items-start gap-3 border-danger/40 bg-surface-subtle p-5 sm:flex-row sm:items-center sm:justify-between',
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-danger" />
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold text-foreground">{title}</h3>
            {code ? (
              <span className="rounded-full border border-border bg-surface px-2 py-0.5 font-mono text-xs text-muted-foreground">
                {code}
              </span>
            ) : null}
          </div>
          <p className="text-sm text-muted-foreground leading-relaxed">{description}</p>
        </div>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </Card>
  );
}

export function AuthQuotaGuardBanner({
  tone = 'warning',
  title,
  description,
  action,
  className,
}: {
  tone?: 'warning' | 'danger';
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      role="status"
      className={cn(
        'flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between',
        tone === 'danger'
          ? 'border-danger/50 bg-surface-subtle'
          : 'border-warning/50 bg-surface-subtle',
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <ShieldAlert
          className={cn('mt-0.5 h-5 w-5 shrink-0', tone === 'danger' ? 'text-danger' : 'text-warning')}
        />
        <div>
          <p className="text-sm font-semibold text-foreground">{title}</p>
          <p className="mt-0.5 text-xs text-muted-foreground leading-relaxed">{description}</p>
        </div>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export function ProductGridSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div
      aria-label="Đang tải danh sách sản phẩm"
      className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4"
    >
      {Array.from({ length: count }).map((_, index) => (
        <Card key={index} className="overflow-hidden p-3 space-y-3">
          <Skeleton className="aspect-[3/4] w-full rounded-md" />
          <Skeleton className="h-4 w-4/5" />
          <Skeleton className="h-4 w-2/5" />
        </Card>
      ))}
    </div>
  );
}

export function ProductDetailSkeleton() {
  return (
    <div aria-label="Đang tải chi tiết sản phẩm" className="grid grid-cols-1 gap-8 lg:grid-cols-2">
      <div className="space-y-3">
        <Skeleton className="aspect-[3/4] w-full rounded-lg" />
        <div className="grid grid-cols-4 gap-3">
          <Skeleton className="aspect-square w-full" />
          <Skeleton className="aspect-square w-full" />
          <Skeleton className="aspect-square w-full" />
          <Skeleton className="aspect-square w-full" />
        </div>
      </div>
      <div className="space-y-4">
        <Skeleton className="h-8 w-3/4" />
        <Skeleton className="h-6 w-1/3" />
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    </div>
  );
}
