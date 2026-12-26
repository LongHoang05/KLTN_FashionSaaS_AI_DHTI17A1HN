'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Box, Search, ShoppingBag, User, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { getTenantCartCount, subscribeTenantCart } from '@/lib/cart-storage';
import type { StoreThemePreset } from '@/lib/storefront-types';

export interface StorefrontHeaderProps {
  tenantSlug: string;
  shopName: string;
  preset: StoreThemePreset;
}

export function StorefrontHeader({ tenantSlug, shopName, preset }: StorefrontHeaderProps) {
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

  const isStreet = preset === 'street-vibe';

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur-xs">
      <div className="mx-auto grid h-16 max-w-7xl grid-cols-12 items-center gap-4 px-4 sm:px-8">
        {/* Left: Editorial Brand Mark */}
        <div className="col-span-6 flex items-center md:col-span-3">
          <Link
            href={`/s/${tenantSlug}`}
            className="inline-flex min-h-11 items-center font-display text-lg font-bold uppercase tracking-tight text-foreground transition-colors hover:text-accent sm:text-xl"
          >
            {shopName}
          </Link>
        </div>

        {/* Center: Clean Editorial Nav Links (Matches Stitch SCR-03 & SCR-03B) */}
        <nav
          aria-label="Điều hướng chính"
          className="col-span-6 hidden items-center justify-center gap-8 md:flex"
        >
          <Link
            href={`/s/${tenantSlug}/products?category=${isStreet ? 'ao-street' : 'ao-cong-so'}`}
            className="text-sm font-medium text-foreground transition-colors hover:text-accent"
          >
            Áo
          </Link>
          <Link
            href={`/s/${tenantSlug}/products?category=${isStreet ? 'quan-cargo' : 'quan-chan-vay'}`}
            className="text-sm font-medium text-foreground transition-colors hover:text-accent"
          >
            {isStreet ? 'Quần & Cargo' : 'Quần & Váy'}
          </Link>
          <Link
            href={`/s/${tenantSlug}#phoi-do`}
            className="text-sm font-medium text-foreground transition-colors hover:text-accent"
          >
            Phối đồ
          </Link>
          <Link
            href={`/s/${tenantSlug}/tryon/ar`}
            className={
              isStreet
                ? 'inline-flex items-center gap-1.5 rounded-sm bg-accent px-3 py-1 text-sm font-medium text-accent-foreground transition-opacity hover:opacity-90'
                : 'inline-flex items-center gap-1.5 text-sm font-medium text-accent transition-opacity hover:opacity-80'
            }
          >
            <Box className="h-4 w-4" aria-hidden="true" />
            <span>Thử đồ AR</span>
          </Link>
        </nav>

        {/* Right: 44x44 Icon Actions (Search, Cart with numeric badge, Account) */}
        <div className="col-span-6 flex items-center justify-end gap-1.5 md:col-span-3">
          <button
            type="button"
            aria-label={searchOpen ? 'Đóng tìm kiếm' : 'Tìm kiếm sản phẩm'}
            onClick={() => setSearchOpen((prev) => !prev)}
            className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-md text-foreground transition-colors hover:bg-surface-subtle"
          >
            {searchOpen ? <X className="h-5 w-5" /> : <Search className="h-5 w-5" />}
          </button>

          <Link
            href={`/s/${tenantSlug}/checkout`}
            aria-label={`Giỏ hàng (${cartCount} sản phẩm)`}
            className="relative inline-flex h-11 w-11 items-center justify-center rounded-md text-foreground transition-colors hover:bg-surface-subtle"
          >
            <ShoppingBag className="h-5 w-5" />
            <span
              role="status"
              aria-hidden="true"
              className={`absolute right-1 top-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 font-mono text-[11px] tabular-nums ${
                isStreet
                  ? 'bg-accent text-accent-foreground'
                  : 'bg-primary text-primary-foreground'
              }`}
            >
              {cartCount}
            </span>
          </Link>

          <Link
            href={`/login?next=${encodeURIComponent(`/s/${tenantSlug}`)}`}
            aria-label="Tài khoản"
            className="inline-flex h-11 w-11 items-center justify-center rounded-md text-foreground transition-colors hover:bg-surface-subtle"
          >
            <User className="h-5 w-5" />
          </Link>
        </div>
      </div>

      {/* Expandable Search Bar */}
      {searchOpen ? (
        <div className="border-t border-border bg-surface px-4 py-3 sm:px-8">
          <form onSubmit={handleSearch} role="search" className="mx-auto flex max-w-2xl items-center gap-2">
            <Input
              type="search"
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Tìm tiếng Việt (vd: áo sơ mi linen trắng đi làm)..."
              aria-label="Nhập từ khóa tìm kiếm"
            />
            <button
              type="submit"
              className="inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground hover:opacity-90"
            >
              Tìm
            </button>
          </form>
        </div>
      ) : null}
    </header>
  );
}
