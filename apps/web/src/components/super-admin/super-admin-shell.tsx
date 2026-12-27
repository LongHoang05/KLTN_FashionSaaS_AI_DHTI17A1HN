'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { Activity, Building2, Cpu, Home, Layers, LogIn, ShieldCheck } from 'lucide-react';

const NAV_ITEMS = [
  {
    href: '/super-admin',
    label: 'Tổng quan hệ thống',
    icon: Activity,
  },
  {
    href: '/super-admin/tenants',
    label: 'Quản lý cửa hàng',
    icon: Building2,
  },
  {
    href: '/super-admin/plans',
    label: 'Gói & Hạn mức',
    icon: Layers,
  },
  {
    href: '/super-admin/ai-logs',
    label: 'Tài nguyên AI & Kiểm toán',
    icon: Cpu,
  },
] as const;

interface SuperAdminShellProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  action?: ReactNode;
}

export function SuperAdminShell({ title, subtitle, children, action }: SuperAdminShellProps) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen bg-surface-subtle text-foreground">
      {/* Top Bar (Mobile + Desktop) */}
      <header className="sticky top-0 z-30 h-16 border-b border-border bg-surface">
        <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Link
              href="/super-admin"
              className="inline-flex min-h-11 items-center gap-2.5 text-sm font-semibold tracking-tight text-primary"
            >
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] bg-primary text-primary-foreground">
                <ShieldCheck className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
              </span>
              <span>Super Admin</span>
            </Link>
            <span className="hidden rounded-[4px] bg-surface-subtle px-2 py-0.5 text-xs text-muted-foreground sm:inline">
              Quản trị nền tảng đa cửa hàng
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-[6px] border border-border bg-surface px-3.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-subtle"
            >
              <Home className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Trang chủ</span>
            </Link>
            <Link
              href="/login"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-[6px] border border-border bg-surface px-3.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-subtle"
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Tài khoản</span>
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-[1440px] grid-cols-1 lg:grid-cols-12 lg:items-start">
        {/* Sidebar — fixed/sticky below top bar */}
        <aside className="sticky top-16 z-20 border-b border-border bg-surface lg:col-span-3 lg:h-[calc(100vh-64px)] lg:overflow-y-auto lg:border-b-0 lg:border-r xl:col-span-2">
          <nav
            aria-label="Điều hướng Super Admin"
            className="flex gap-1.5 overflow-x-auto px-4 py-3 lg:flex-col lg:px-3 lg:py-6"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === '/super-admin'
                  ? pathname === '/super-admin'
                  : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? 'page' : undefined}
                  className={`inline-flex min-h-11 shrink-0 items-center gap-2.5 rounded-[6px] px-3.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:bg-surface-subtle hover:text-foreground'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" strokeWidth={1.7} aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </aside>

        {/* Main Workspace */}
        <main className="px-4 py-6 sm:px-6 lg:col-span-9 lg:px-8 lg:py-8 xl:col-span-10">
          <div className="mb-6 flex flex-col justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-end">
            <div>
              <h1 className="text-2xl font-semibold tracking-[-0.015em] text-foreground">
                {title}
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
            </div>
            {action ? <div className="shrink-0">{action}</div> : null}
          </div>

          {children}
        </main>
      </div>
    </div>
  );
}
