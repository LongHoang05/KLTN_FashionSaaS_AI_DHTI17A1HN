import type { ReactNode } from 'react';

interface StorefrontLayoutProps {
  children: ReactNode;
  params: Promise<{ slug: string }>;
}

export default async function StorefrontLayout({ children, params }: StorefrontLayoutProps) {
  const { slug } = await params;
  const presetTheme = slug === 'street-vibe' ? 'street-vibe' : 'urban-basic';

  return (
    <div data-theme={presetTheme} className="min-h-screen bg-surface text-foreground">
      {children}
      {/* Phase 0 slot: SCR-07 AI Stylist FAB/Drawer & Consent 1 Banner */}
    </div>
  );
}
