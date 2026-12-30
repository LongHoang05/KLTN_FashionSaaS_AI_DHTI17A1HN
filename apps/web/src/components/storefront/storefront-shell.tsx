'use client';

import { useState, type ReactNode } from 'react';
import { Sparkles } from 'lucide-react';
import { AiStylistDrawer } from '@/components/ai-stylist';
import { BehaviorConsentBanner } from '@/components/consent';
import { MobileBottomNav } from './mobile-bottom-nav';
import { StorefrontFooter } from './storefront-footer';
import { StorefrontHeader } from './storefront-header';
import type { StorefrontCategory } from '@/lib/storefront-types';

export interface StorefrontShellProps {
  tenantSlug: string;
  shopName: string;
  exchangeWindowDays: number;
  shippingPolicyNote: string;
  contactEmail: string | null;
  categories?: StorefrontCategory[];
  children: ReactNode;
}

export function StorefrontShell({
  tenantSlug,
  shopName,
  exchangeWindowDays,
  shippingPolicyNote,
  contactEmail,
  categories,
  children,
}: StorefrontShellProps) {
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [stylistOpen, setStylistOpen] = useState(false);

  return (
    <div className="flex min-h-screen flex-col bg-surface text-foreground">
      <StorefrontHeader tenantSlug={tenantSlug} shopName={shopName} categories={categories} />
      <main className="w-full flex-1">{children}</main>
      <StorefrontFooter
        tenantSlug={tenantSlug}
        shopName={shopName}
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

      {/* Bottom-Right Floating AI Stylist Trigger (Opens SCR-07 Drawer on every Storefront page) */}
      <button
        type="button"
        onClick={() => setStylistOpen(true)}
        aria-label="Mở AI Stylist"
        className="fixed bottom-16 right-4 z-30 inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-[6px] border border-border bg-accent px-4 py-2.5 text-sm font-medium text-accent-foreground shadow-md transition-opacity hover:opacity-95 md:bottom-6 md:right-8"
      >
        <Sparkles className="h-4 w-4" aria-hidden="true" />
        <span>AI Stylist</span>
      </button>

      <AiStylistDrawer
        open={stylistOpen}
        onClose={() => setStylistOpen(false)}
        tenantSlug={tenantSlug}
        shopName={shopName}
        exchangeWindowDays={exchangeWindowDays}
        shippingPolicyNote={shippingPolicyNote}
      />
    </div>
  );
}
