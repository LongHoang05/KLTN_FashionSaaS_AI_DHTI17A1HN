'use client';

import Link from 'next/link';
import { Shield } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { StoreThemePreset } from '@/lib/storefront-types';

export interface StorefrontFooterProps {
  tenantSlug: string;
  shopName: string;
  preset: StoreThemePreset;
  exchangeWindowDays: number;
  shippingPolicyNote: string;
  contactEmail: string | null;
  onOpenPrivacySettings: () => void;
}

export function StorefrontFooter({
  tenantSlug,
  shopName,
  preset,
  exchangeWindowDays,
  shippingPolicyNote,
  contactEmail,
  onOpenPrivacySettings,
}: StorefrontFooterProps) {
  const isStreet = preset === 'street-vibe' || tenantSlug === 'street-vibe';
  const otherShopSlug = isStreet ? 'urban-basic' : 'street-vibe';
  const otherShopLabel = isStreet ? 'Chuyển sang Urban Basic (Sáng)' : 'Chuyển sang Street Vibe (Tối)';

  return (
    <footer className="border-t border-border bg-surface pb-28 pt-10 md:pb-24">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 text-sm text-muted-foreground sm:px-8 md:flex-row md:items-center md:justify-between">
        <div className="space-y-1">
          <p className="font-medium text-foreground">
            © 2026 {shopName} · Multi-Tenant Fashion SaaS
          </p>
          <p className="text-xs text-muted-foreground">
            {shippingPolicyNote}
            {contactEmail ? ` · ${contactEmail}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <span className="text-xs">Chính sách đổi size {exchangeWindowDays} ngày</span>

          {isStreet ? (
            <span className="rounded-sm bg-accent px-2.5 py-1 font-mono text-xs text-accent-foreground">
              DARK PRESET ACTIVE
            </span>
          ) : null}

          <Link
            href={`/s/${otherShopSlug}`}
            className="inline-flex min-h-11 items-center rounded-md border border-border bg-surface-subtle px-3 text-xs font-medium text-foreground transition-colors hover:border-primary"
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
