'use client';

import { useState, type ReactNode } from 'react';
import { BehaviorConsentBanner } from '@/components/consent';
import { MobileBottomNav } from './mobile-bottom-nav';
import { StorefrontFooter } from './storefront-footer';
import { StorefrontHeader } from './storefront-header';

export interface StorefrontShellProps {
  tenantSlug: string;
  shopName: string;
  shippingPolicyNote: string;
  contactEmail: string | null;
  children: ReactNode;
}

export function StorefrontShell({
  tenantSlug,
  shopName,
  shippingPolicyNote,
  contactEmail,
  children,
}: StorefrontShellProps) {
  const [privacyOpen, setPrivacyOpen] = useState(false);

  return (
    <div className="flex min-h-screen flex-col bg-surface text-foreground">
      <StorefrontHeader tenantSlug={tenantSlug} shopName={shopName} />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:py-8">{children}</main>
      <StorefrontFooter
        tenantSlug={tenantSlug}
        shopName={shopName}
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
    </div>
  );
}
