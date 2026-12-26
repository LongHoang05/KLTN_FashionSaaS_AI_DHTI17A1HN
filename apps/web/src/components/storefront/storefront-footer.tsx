'use client';

import Link from 'next/link';
import { Shield } from 'lucide-react';
import { Button } from '@/components/ui/button';

export interface StorefrontFooterProps {
  tenantSlug: string;
  shopName: string;
  shippingPolicyNote: string;
  contactEmail: string | null;
  onOpenPrivacySettings: () => void;
}

export function StorefrontFooter({
  tenantSlug,
  shopName,
  shippingPolicyNote,
  contactEmail,
  onOpenPrivacySettings,
}: StorefrontFooterProps) {
  const otherShopSlug = tenantSlug === 'street-vibe' ? 'urban-basic' : 'street-vibe';
  const otherShopLabel =
    tenantSlug === 'street-vibe' ? 'Xem Shop A (Urban Basic)' : 'Xem Shop B (Street Vibe)';

  return (
    <footer className="mt-12 border-t border-border bg-surface-subtle pb-20 md:pb-8">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1.5">
          <p className="font-display text-sm font-semibold text-foreground">{shopName}</p>
          <p className="text-xs text-muted-foreground">{shippingPolicyNote}</p>
          {contactEmail ? (
            <p className="text-xs text-muted-foreground">Liên hệ: {contactEmail}</p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            href={`/s/${otherShopSlug}`}
            className="inline-flex min-h-11 items-center rounded-md border border-border bg-surface px-3 text-xs font-medium text-foreground hover:bg-surface-subtle"
          >
            {otherShopLabel}
          </Link>

          <Button variant="ghost" size="sm" onClick={onOpenPrivacySettings}>
            <Shield className="h-4 w-4 text-accent" />
            <span>Cài đặt riêng tư</span>
          </Button>
        </div>
      </div>
    </footer>
  );
}
