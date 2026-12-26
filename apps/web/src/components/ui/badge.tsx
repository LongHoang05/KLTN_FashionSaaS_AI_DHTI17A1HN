import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

export type BadgeVariant = 'default' | 'primary' | 'accent' | 'outline' | 'success' | 'warning' | 'danger';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

const BADGE_CLASSES: Record<BadgeVariant, string> = {
  default: 'bg-surface-subtle text-foreground border border-border',
  primary: 'bg-primary text-primary-foreground',
  accent: 'bg-accent text-accent-foreground',
  outline: 'border border-border bg-surface text-muted-foreground',
  success: 'bg-success text-primary-foreground',
  warning: 'bg-warning text-primary-foreground',
  danger: 'bg-danger text-primary-foreground',
};

export function Badge({ variant = 'default', className, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium leading-5',
        BADGE_CLASSES[variant],
        className,
      )}
      {...props}
    />
  );
}
