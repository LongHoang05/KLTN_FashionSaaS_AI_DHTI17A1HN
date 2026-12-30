'use client';

import Link from 'next/link';
import { Shield } from 'lucide-react';
import { Button } from '@/components/ui/button';

export interface StorefrontFooterProps {
  tenantSlug: string;
  shopName: string;
  exchangeWindowDays: number;
  shippingPolicyNote: string;
  contactEmail: string | null;
  onOpenPrivacySettings: () => void;
}

export function StorefrontFooter({
  tenantSlug,
  shopName,
  exchangeWindowDays,
  shippingPolicyNote,
  contactEmail,
  onOpenPrivacySettings,
}: StorefrontFooterProps) {
  return (
    <footer className="border-t border-border bg-surface pb-28 pt-10 md:pb-20">
      <div className="mx-auto flex max-w-[1280px] flex-col gap-6 px-4 text-sm text-muted-foreground sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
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

          <Link
            href={`/s/${tenantSlug}/orders`}
            className="text-xs font-medium text-foreground underline underline-offset-4 transition-colors hover:text-accent"
          >
            Đơn của tôi
          </Link>

          <Button variant="ghost" size="sm" onClick={onOpenPrivacySettings}>
            <Shield className="h-4 w-4 text-accent" aria-hidden="true" />
            <span>Cài đặt riêng tư</span>
          </Button>
        </div>
      </div>
    </footer>
  );
}
