'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Camera, Home, Package, Search } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface MobileBottomNavProps {
  tenantSlug: string;
}

export function MobileBottomNav({ tenantSlug }: MobileBottomNavProps) {
  const pathname = usePathname();
  const base = `/s/${tenantSlug}`;

  const items = [
    {
      label: 'Trang chủ',
      href: base,
      icon: Home,
      active: pathname === base,
    },
    {
      label: 'Tìm AI',
      href: `${base}/products`,
      icon: Search,
      active: pathname.startsWith(`${base}/products`),
    },
    {
      label: 'Thử AR',
      href: `${base}/tryon/ar`,
      icon: Camera,
      active: pathname.startsWith(`${base}/tryon`),
    },
    {
      label: 'Đơn',
      href: `${base}/orders`,
      icon: Package,
      active: pathname.startsWith(`${base}/orders`),
    },
  ];

  return (
    <nav
      aria-label="Điều hướng di động"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface shadow-xs md:hidden"
    >
      <ul className="grid grid-cols-4">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={item.active ? 'page' : undefined}
                className={cn(
                  'flex min-h-14 flex-col items-center justify-center gap-1 px-2 text-xs font-medium transition-colors',
                  item.active ? 'text-accent' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <Icon className="h-5 w-5" />
                <span>{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
