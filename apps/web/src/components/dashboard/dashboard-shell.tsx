'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BarChart3,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  ReceiptText,
  Settings,
  Shirt,
  Tag,
  UserCheck,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { KNOWN_DEMO_TENANTS, useDashboardSession } from './dashboard-context';

interface NavItem {
  label: string;
  href: string;
  icon: typeof LayoutDashboard;
  accentIcon?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Tổng quan', href: '/dashboard', icon: LayoutDashboard },
  { label: 'Phân tích AI & K-Means', href: '/dashboard/insights', icon: BarChart3, accentIcon: true },
  { label: 'Sản phẩm & Media', href: '/dashboard/products', icon: Shirt },
  { label: 'Đơn hàng', href: '/dashboard/orders', icon: ReceiptText },
  { label: 'Mã giảm giá', href: '/dashboard/coupons', icon: Tag },
  { label: 'Kho & Nhân viên', href: '/dashboard/staff', icon: Package },
  { label: 'Cài đặt giao diện & VietQR', href: '/dashboard/settings', icon: Settings },
];

export function DashboardShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const session = useDashboardSession();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-surface-subtle">
      <div className="flex flex-col gap-6 p-5">
        {/* Tenant Identity (Matches Stitch SCR-11/12/13) */}
        <div className="flex flex-col gap-1 border-b border-border pb-4">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-base font-semibold text-foreground">
              {session.tenantName}
            </span>
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full bg-success"
              aria-label="Đang hoạt động"
            />
          </div>
          <span className="truncate font-mono text-xs text-muted-foreground">
            /s/{session.tenantSlug}
          </span>
          <span className="font-mono text-[11px] font-medium text-accent">
            Gói {session.planCode} · Active
          </span>
        </div>

        {/* Navigation Links (7 Merchant Screens SCR-11..17) */}
        <nav aria-label="Menu cửa hàng" className="flex flex-col gap-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === '/dashboard'
                ? pathname === '/dashboard'
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex min-h-11 items-center gap-3 rounded-md px-3 text-sm transition-colors',
                  active
                    ? 'bg-primary font-medium text-primary-foreground'
                    : 'text-foreground hover:bg-surface',
                )}
              >
                <Icon
                  className={cn(
                    'h-[18px] w-[18px] shrink-0',
                    active
                      ? 'text-primary-foreground'
                      : item.accentIcon
                        ? 'text-accent'
                        : 'text-muted-foreground',
                  )}
                  aria-hidden="true"
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Footer Actions: Tenant Switcher (demo / Super Admin only) + View Storefront + Auth */}
      <div className="flex flex-col gap-3 border-t border-border p-5">
        {session.canSwitchDemoTenant ? (
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="dashboard-tenant-select"
              className="font-mono text-[11px] uppercase tracking-wide text-muted-foreground"
            >
              Tenant ngữ cảnh (RLS)
            </label>
            <select
              id="dashboard-tenant-select"
              value={session.tenantId}
              onChange={(event) => {
                const found = KNOWN_DEMO_TENANTS.find((t) => t.id === event.target.value);
                if (found) session.setActiveTenant(found);
              }}
              className="min-h-11 w-full rounded-md border border-border bg-surface px-2.5 text-xs font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              {!KNOWN_DEMO_TENANTS.some((t) => t.id === session.tenantId) ? (
                <option value={session.tenantId}>
                  {session.tenantName} ({session.tenantSlug})
                </option>
              ) : null}
              {KNOWN_DEMO_TENANTS.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.name} ({option.slug})
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div className="rounded-md border border-border bg-surface px-3 py-2 text-[11px]">
            <p className="font-mono uppercase tracking-wide text-muted-foreground">
              Cửa hàng đang quản trị
            </p>
            <p className="mt-0.5 truncate font-semibold text-foreground">
              {session.tenantName} ({session.tenantSlug})
            </p>
          </div>
        )}

        <Link
          href={`/s/${session.tenantSlug}`}
          className="inline-flex min-h-11 items-center justify-between rounded-md border border-border bg-surface px-3 text-xs font-medium text-foreground transition-colors hover:bg-surface-subtle"
        >
          <span>Xem Storefront</span>
          <ExternalLink className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
        </Link>

        {session.isAuthenticated ? (
          <div className="flex flex-col gap-1.5 rounded-md border border-border bg-surface px-3 py-2">
            <div className="flex items-center gap-2 text-xs text-foreground">
              <UserCheck className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
              <span className="truncate font-medium">
                {session.actorEmail ?? 'Đã đăng nhập'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] text-muted-foreground">
                {session.actorRole}
              </span>
              <button
                type="button"
                onClick={() => void session.logout()}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-danger hover:underline"
              >
                <LogOut className="h-3 w-3" aria-hidden="true" />
                <span>Đăng xuất</span>
              </button>
            </div>
          </div>
        ) : (
          <Link
            href="/login?next=/dashboard"
            className="inline-flex min-h-11 items-center gap-2 rounded-md px-3 text-xs text-muted-foreground transition-colors hover:bg-surface hover:text-foreground"
          >
            <UserCheck className="h-4 w-4 text-accent" aria-hidden="true" />
            <span className="truncate">Đăng nhập Tenant Admin</span>
          </Link>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen flex-col bg-surface text-foreground lg:flex-row">
      {/* Mobile / Tablet Sticky Top Bar with Hamburger */}
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-surface px-4 lg:hidden">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Mở menu quản trị"
            className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-md border border-border bg-surface text-foreground hover:bg-surface-subtle"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="flex flex-col">
            <span className="text-sm font-semibold text-foreground">{session.tenantName}</span>
            <span className="font-mono text-[11px] text-accent">Merchant Dashboard</span>
          </div>
        </div>

        <Link
          href={`/s/${session.tenantSlug}`}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-border px-3 text-xs font-medium text-foreground"
        >
          <span>Shop</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </Link>
      </header>

      {/* Mobile Drawer Overlay */}
      {mobileMenuOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true">
          <div
            aria-hidden="true"
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-foreground/40 backdrop-blur-[1px]"
          />
          <div className="relative z-10 flex w-72 max-w-[85vw] flex-col border-r border-border bg-surface-subtle shadow-md">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Đóng menu"
              className="absolute right-3 top-3 inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-md text-foreground hover:bg-surface"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebarContent}
          </div>
        </div>
      ) : null}

      {/* Fixed Desktop Left Sidebar (240px — Matches Stitch SCR-11/12/13) */}
      <aside className="hidden w-60 shrink-0 border-r border-border lg:block">
        <div className="sticky top-0 h-screen overflow-y-auto">{sidebarContent}</div>
      </aside>

      {/* Main Workspace */}
      <main className="min-w-0 flex-1 bg-surface p-4 sm:p-6 lg:p-8">{children}</main>
    </div>
  );
}
