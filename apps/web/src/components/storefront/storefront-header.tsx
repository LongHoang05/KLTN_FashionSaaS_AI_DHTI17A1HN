'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Camera, Search, ShoppingBag, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { getTenantCartCount, subscribeTenantCart } from '@/lib/cart-storage';

export interface StorefrontHeaderProps {
  tenantSlug: string;
  shopName: string;
}

export function StorefrontHeader({ tenantSlug, shopName }: StorefrontHeaderProps) {
  const router = useRouter();
  const [query, setQuery] = useState('');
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
    router.push(target);
  }

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-surface/95 shadow-xs backdrop-blur-xs">
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3">
        <Link
          href={`/s/${tenantSlug}`}
          className="flex min-h-11 shrink-0 items-center gap-2 rounded-md px-2 font-display text-base font-bold tracking-tight text-foreground hover:text-primary sm:text-lg"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-xs font-bold text-primary-foreground">
            {shopName.slice(0, 2).toUpperCase()}
          </span>
          <span className="hidden sm:inline">{shopName}</span>
        </Link>

        <form onSubmit={handleSearch} className="relative flex-1" role="search">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Tìm tiếng Việt hoặc ảnh..."
            aria-label="Tìm kiếm sản phẩm"
            className="pl-9 pr-3"
          />
        </form>

        <nav aria-label="Điều hướng nhanh" className="flex shrink-0 items-center gap-2">
          <Link
            href={`/s/${tenantSlug}/tryon/ar`}
            className="hidden min-h-11 items-center gap-1.5 rounded-md border border-border bg-surface px-3 text-sm font-medium text-accent hover:bg-surface-subtle md:inline-flex"
          >
            <Camera className="h-4 w-4" />
            <span>AR</span>
          </Link>

          <Link
            href={`/s/${tenantSlug}/checkout`}
            aria-label={`Giỏ hàng có ${cartCount} sản phẩm`}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-border bg-surface px-3 text-sm font-medium text-foreground hover:bg-surface-subtle"
          >
            <ShoppingBag className="h-4 w-4" />
            <span className="tabular-nums">Giỏ ({cartCount})</span>
          </Link>

          <Link href={`/login?next=${encodeURIComponent(`/s/${tenantSlug}`)}`} className="hidden sm:inline-flex">
            <Button variant="outline" size="sm">
              <User className="h-4 w-4" />
              <span>ĐN</span>
            </Button>
          </Link>
        </nav>
      </div>
    </header>
  );
}
