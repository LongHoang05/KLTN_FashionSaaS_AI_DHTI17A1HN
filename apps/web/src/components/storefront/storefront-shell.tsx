'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { Sparkles } from 'lucide-react';
import { BehaviorConsentBanner } from '@/components/consent';
import type { StoreThemePreset } from '@/lib/storefront-types';
import { MobileBottomNav } from './mobile-bottom-nav';
import { StorefrontFooter } from './storefront-footer';
import { StorefrontHeader } from './storefront-header';

export interface StorefrontShellProps {
  tenantSlug: string;
  shopName: string;
  preset: StoreThemePreset;
  exchangeWindowDays: number;
  shippingPolicyNote: string;
  contactEmail: string | null;
  children: ReactNode;
}

export function StorefrontShell({
  tenantSlug,
  shopName,
  preset,
  exchangeWindowDays,
  shippingPolicyNote,
  contactEmail,
  children,
}: StorefrontShellProps) {
  const [privacyOpen, setPrivacyOpen] = useState(false);

  return (
    <div className="flex min-h-screen flex-col bg-surface text-foreground">
      <StorefrontHeader tenantSlug={tenantSlug} shopName={shopName} preset={preset} />
      <main className="w-full flex-1">{children}</main>
      <StorefrontFooter
        tenantSlug={tenantSlug}
        shopName={shopName}
        preset={preset}
        exchangeWindowDays={exchangeWindowDays}
        shippingPolicyNote={shippingPolicyNote}
        contactEmail={contactEmail}
        onOpenPrivacySettings={() => setPrivacyOpen(true)}
      />
      <MobileBottomNav tenantSlug={tenantSlug} />
      <BehaviorConsentBanner
        tenantSlug={tenantSlug}
        forceOpen={privacyOpen}
        onCloseForceOpen={() => setPrivacyOpen(false)}
      />

      {/* Bottom-Right Compact AI Stylist Floating Pill (Matches Stitch SCR-03) */}
      <Link
        href={`/s/${tenantSlug}/products`}
        aria-label="Mở AI Stylist"
        className="fixed bottom-20 right-4 z-30 hidden items-center gap-2 rounded-full border border-border bg-accent px-4 py-2.5 text-sm font-medium text-accent-foreground shadow-xs transition-opacity hover:opacity-95 md:bottom-6 md:right-8 md:inline-flex"
      >
        <Sparkles className="h-4 w-4" aria-hidden="true" />
        <span>AI Stylist</span>
      </Link>
    </div>
  );
}
