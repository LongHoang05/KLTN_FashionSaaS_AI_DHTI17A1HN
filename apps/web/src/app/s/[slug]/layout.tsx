import type { CSSProperties, ReactNode } from 'react';
import { StorefrontShell } from '@/components/storefront';
import { fetchStoreConfig } from '@/lib/storefront-client';

interface StorefrontLayoutProps {
  children: ReactNode;
  params: Promise<{ slug: string }>;
}

export default async function StorefrontLayout({ children, params }: StorefrontLayoutProps) {
  const { slug } = await params;
  const { config } = await fetchStoreConfig(slug);

  const presetTheme =
    config?.preset ?? (slug.toLowerCase() === 'street-vibe' ? 'street-vibe' : 'urban-basic');
  const shopName = config?.name ?? slug;
  const exchangeWindowDays = config?.exchangeWindowDays ?? (presetTheme === 'street-vibe' ? 3 : 7);
  const shippingPolicyNote =
    config?.shippingPolicyNote ??
    (presetTheme === 'street-vibe'
      ? 'Đồng giá ship 25.000 ₫ · Đổi size nguyên tag trong 3 ngày'
      : 'Giao nhanh 2–3 ngày · Miễn phí đơn từ 500.000 ₫');

  const customThemeStyle: CSSProperties = {};
  const theme = config?.themeConfig;
  if (theme?.color_primary) {
    (customThemeStyle as Record<string, string>)['--color-primary'] = theme.color_primary;
  }
  if (theme?.color_accent) {
    (customThemeStyle as Record<string, string>)['--color-accent'] = theme.color_accent;
  }
  if (theme?.color_surface) {
    (customThemeStyle as Record<string, string>)['--color-surface'] = theme.color_surface;
  }

  return (
    <div
      data-theme={presetTheme}
      style={customThemeStyle}
      className="min-h-screen bg-surface text-foreground"
    >
      <StorefrontShell
        tenantSlug={slug}
        shopName={shopName}
        preset={presetTheme}
        exchangeWindowDays={exchangeWindowDays}
        shippingPolicyNote={shippingPolicyNote}
        contactEmail={config?.contactEmail ?? null}
      >
        {children}
      </StorefrontShell>
    </div>
  );
}
