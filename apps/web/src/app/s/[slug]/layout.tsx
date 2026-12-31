import type { CSSProperties, ReactNode } from 'react';
import { StorefrontShell } from '@/components/storefront';
import { isValidHexColor } from '@/lib/format';
import { fetchStoreConfig, fetchStorefrontCatalog } from '@/lib/storefront-client';

interface StorefrontLayoutProps {
  children: ReactNode;
  params: Promise<{ slug: string }>;
}

/**
 * Single neutral minimalist editorial base theme (DESIGN.md v2.0).
 * Only applies dynamic CSS variable overrides when Tenant Admin customizes
 * `tenants.theme_config` JSONB at SCR-14 (/dashboard/settings).
 */
export default async function StorefrontLayout({ children, params }: StorefrontLayoutProps) {
  const { slug } = await params;
  const [{ config }, { categories }] = await Promise.all([
    fetchStoreConfig(slug),
    fetchStorefrontCatalog(slug),
  ]);

  const shopName = config?.name ?? slug;
  const exchangeWindowDays = config?.exchangeWindowDays ?? 7;
  const shippingPolicyNote =
    config?.shippingPolicyNote ?? 'Giao nhanh 2–3 ngày · Miễn phí đơn từ 500.000 ₫';

  const customThemeStyle: CSSProperties = {};
  const styleVars = customThemeStyle as Record<string, string>;
  const theme = config?.themeConfig;
  if (isValidHexColor(theme?.color_primary)) {
    styleVars['--color-primary'] = theme.color_primary;
  }
  if (isValidHexColor(theme?.color_accent)) {
    styleVars['--color-accent'] = theme.color_accent;
  }
  if (isValidHexColor(theme?.color_surface)) {
    styleVars['--color-surface'] = theme.color_surface;
  }

  return (
    <div style={customThemeStyle} className="min-h-screen bg-surface text-foreground">
      <StorefrontShell
        tenantSlug={slug}
        shopName={shopName}
        exchangeWindowDays={exchangeWindowDays}
        shippingPolicyNote={shippingPolicyNote}
        contactEmail={config?.contactEmail ?? null}
        categories={categories}
      >
        {children}
      </StorefrontShell>
    </div>
  );
}
