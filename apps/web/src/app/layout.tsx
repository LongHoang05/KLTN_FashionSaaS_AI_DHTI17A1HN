import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'Fashion SaaS AI — Multi-Tenant Platform',
  description: 'Nền tảng SaaS bán hàng thời trang đa cửa hàng tích hợp AI tự host',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="vi">
      <body className="min-h-screen bg-surface text-foreground antialiased">{children}</body>
    </html>
  );
}
