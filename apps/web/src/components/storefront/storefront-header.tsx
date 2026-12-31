'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Box, Package, Search, ShoppingBag, User, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { getTenantCartCount, subscribeTenantCart } from '@/lib/cart-storage';
import type { StorefrontCategory } from '@/lib/storefront-types';

export interface StorefrontHeaderProps {
  tenantSlug: string;
  shopName: string;
  categories?: StorefrontCategory[];
}

const DEFAULT_NAV_CATEGORIES = [
  { slug: 'ao', label: 'Áo' },
  { slug: 'quan-vay', label: 'Quần & Váy' },
  { slug: 'giay-dep', label: 'Giày dép' },
  { slug: 'tui-xach', label: 'Túi xách' },
  { slug: 'trang-suc-dong-ho', label: 'Trang sức & Đồng hồ' },
];

export function StorefrontHeader({ tenantSlug, shopName }: StorefrontHeaderProps) {
  const navCategories = DEFAULT_NAV_CATEGORIES;
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [cartCount, setCartCount] = useState(0);

  useEffect(() => {
    const sync = () => setCartCount(getTenantCartCount(tenantSlug));
    sync();
    return subscribeTenantCart(tenantSlug, sync);
  }, [tenantSlug]);

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = query.trim();
    const target = trimmed
      ? `/s/${tenantSlug}/products?q=${encodeURIComponent(trimmed)}`
      : `/s/${tenantSlug}/products`;
    setSearchOpen(false);
    router.push(target);
  }

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur-xs">
      <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Left: Editorial Brand Mark */}
        <Link
          href={`/s/${tenantSlug}`}
          className="inline-flex min-h-11 shrink-0 items-center font-display text-lg font-semibold uppercase tracking-tight text-primary transition-opacity hover:opacity-80 sm:text-xl"
        >
          {shopName}
        </Link>

        {/* Center: 05 Fashion Categories + AR Try-On Link (Desktop) */}
        <nav
          aria-label="Điều hướng danh mục chính"
          className="hidden items-center justify-center gap-5 lg:flex xl:gap-7"
        >
          {navCategories.map((item) => (
            <Link
              key={item.slug}
              href={`/s/${tenantSlug}/products?category=${item.slug}`}
              className="whitespace-nowrap text-sm font-medium text-foreground transition-colors hover:text-accent"
            >
              {item.label}
            </Link>
          ))}
          <Link
            href={`/s/${tenantSlug}/tryon/ar`}
            className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-medium text-accent transition-opacity hover:opacity-80"
          >
            <Box className="h-4 w-4" aria-hidden="true" />
            <span>Thử đồ AR</span>
          </Link>
        </nav>

        {/* Right: 44x44 Icon Actions (Search, Cart, Account) */}
        <div className="flex shrink-0 items-center justify-end gap-1">
          <button
            type="button"
            aria-label={searchOpen ? 'Đóng tìm kiếm' : 'Tìm kiếm sản phẩm'}
            onClick={() => setSearchOpen((prev) => !prev)}
            className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-[6px] text-foreground transition-colors hover:bg-surface-subtle"
          >
            {searchOpen ? <X className="h-5 w-5" /> : <Search className="h-5 w-5" />}
          </button>

          <Link
            href={`/s/${tenantSlug}/checkout`}
            aria-label={`Giỏ hàng (${cartCount} sản phẩm)`}
            className="relative inline-flex h-11 w-11 items-center justify-center rounded-[6px] text-foreground transition-colors hover:bg-surface-subtle"
          >
            <ShoppingBag className="h-5 w-5" />
            <span
              role="status"
              aria-hidden="true"
              className="absolute right-1 top-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 font-mono text-[11px] text-primary-foreground tabular-nums"
            >
              {cartCount}
            </span>
          </Link>

          <Link
            href={`/s/${tenantSlug}/orders`}
            aria-label="Đơn hàng của tôi"
            title="Đơn hàng của tôi"
            className="hidden h-11 w-11 items-center justify-center rounded-[6px] text-foreground transition-colors hover:bg-surface-subtle md:inline-flex"
          >
            <Package className="h-5 w-5" />
          </Link>

          <Link
            href={`/login?next=${encodeURIComponent(`/s/${tenantSlug}`)}`}
            aria-label="Tài khoản"
            className="inline-flex h-11 w-11 items-center justify-center rounded-[6px] text-foreground transition-colors hover:bg-surface-subtle"
          >
            <User className="h-5 w-5" />
          </Link>
        </div>
      </div>

      {/* Mobile / Tablet horizontal scrollable 05 categories bar */}
      <nav
        aria-label="Danh mục cuộn ngang"
        className="flex items-center gap-4 overflow-x-auto border-t border-border/70 px-4 py-2 sm:px-6 lg:hidden"
      >
        {navCategories.map((item) => (
          <Link
            key={item.slug}
            href={`/s/${tenantSlug}/products?category=${item.slug}`}
            className="shrink-0 whitespace-nowrap py-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            {item.label}
          </Link>
        ))}
        <Link
          href={`/s/${tenantSlug}/tryon/ar`}
          className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap py-1 text-xs font-medium text-accent"
        >
          <Box className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Thử đồ AR</span>
        </Link>
      </nav>

      {/* Expandable Search Bar */}
      {searchOpen ? (
        <div className="border-t border-border bg-surface px-4 py-3 sm:px-6 lg:px-8">
          <form onSubmit={handleSearch} role="search" className="mx-auto flex max-w-2xl items-center gap-2">
            <Input
              type="search"
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Tìm tiếng Việt (vd: áo sơ mi linen trắng, giày loafer, túi tote)..."
              aria-label="Nhập từ khóa tìm kiếm"
            />
            <button
              type="submit"
              className="inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center rounded-[6px] bg-primary px-5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
            >
              Tìm
            </button>
          </form>
        </div>
      ) : null}
    </header>
  );
}
