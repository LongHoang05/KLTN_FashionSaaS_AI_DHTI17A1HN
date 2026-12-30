'use client';

import { useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Box, RefreshCcw, Sparkles } from 'lucide-react';
import { ArCameraConsentModal } from '@/components/consent';
import {
  AuthQuotaGuardBanner,
  Button,
  EmptyState,
  ErrorFallbackState,
  ProductGridSkeleton,
} from '@/components/ui';
import { isProductArReady, supportsVirtualTryOn } from '@/lib/format';
import type {
  StoreConfig,
  StorefrontCategory,
  StorefrontProductSummary,
} from '@/lib/storefront-types';
import { ProductCard } from './product-card';

export interface StorefrontHomeClientProps {
  store: StoreConfig;
  categories: StorefrontCategory[];
  products: StorefrontProductSummary[];
  dataSource: 'api' | 'seed';
  previewState?: string;
}

export function StorefrontHomeClient({
  store,
  categories,
  products,
  dataSource,
  previewState,
}: StorefrontHomeClientProps) {
  const router = useRouter();
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [onlyArReady, setOnlyArReady] = useState(false);
  const [arConsentOpen, setArConsentOpen] = useState(false);

  const filteredProducts = useMemo(() => {
    return products.filter((item) => {
      if (selectedCategory !== 'all' && item.category.slug !== selectedCategory) {
        return false;
      }
      if (onlyArReady) {
        const canTryOn = supportsVirtualTryOn(item);
        if (!canTryOn || !isProductArReady(item.arReady, item.garmentCategory, canTryOn)) {
          return false;
        }
      }
      return true;
    });
  }, [products, selectedCategory, onlyArReady]);

  if (previewState === 'suspended') {
    return (
      <div className="mx-auto max-w-[1280px] px-4 py-12 sm:px-6 lg:px-8">
        <AuthQuotaGuardBanner
          tone="danger"
          title="Cửa hàng đang tạm ngừng hoạt động (TENANT_SUSPENDED)"
          description="Cửa hàng này hiện đang được quản trị viên nền tảng tạm khóa. Vui lòng quay lại sau hoặc xem các cửa hàng khác."
          action={
            <Link href="/">
              <Button variant="outline" size="sm">
                Về trang chủ nền tảng
              </Button>
            </Link>
          }
        />
      </div>
    );
  }

  const heroTitle = store.themeConfig.hero_title ?? 'Tối giản cho mỗi ngày.';
  const heroSubtitle =
    store.themeConfig.hero_subtitle ??
    'Trang phục thiết yếu từ linen, cotton và phụ kiện tinh giản — hỗ trợ tìm kiếm kép, AI Stylist và thử đồ AR/VTON cho danh mục quần áo.';
  const heroCtaLabel = store.themeConfig.hero_cta_label ?? 'Khám phá bộ sưu tập';
  const heroImageUrl =
    store.themeConfig.banner_url?.startsWith('/') ||
    store.themeConfig.banner_url?.startsWith('http')
      ? store.themeConfig.banner_url
      : '/images/storefront/hero-editorial.jpg';

  const leadTopProduct = products.find(
    (p) => supportsVirtualTryOn(p) && isProductArReady(p.arReady, p.garmentCategory, true),
  );
  const leadAccessoryProduct = products.find((p) => !supportsVirtualTryOn(p));

  return (
    <div className="flex flex-col">
      {previewState === 'error' ? (
        <div className="mx-auto w-full max-w-[1280px] px-4 pt-6 sm:px-6 lg:px-8">
          <ErrorFallbackState
            code="API_UNAVAILABLE"
            title="Không thể kết nối máy chủ danh mục"
            description="Hệ thống đã tự động chuyển sang chế độ xem an toàn. Vui lòng thử tải lại khi API sẵn sàng."
            action={
              <Button variant="outline" size="sm" onClick={() => router.refresh()}>
                <RefreshCcw className="h-4 w-4" />
                <span>Thử tải lại</span>
              </Button>
            }
          />
        </div>
      ) : null}

      {/* Minimalist Editorial Hero (Single Neutral Base Theme) */}
      <section className="w-full border-b border-border bg-surface-subtle">
        <div className="mx-auto grid max-w-[1280px] grid-cols-12 items-center gap-8 px-4 py-12 sm:px-6 lg:gap-12 lg:px-8 lg:py-16">
          <div className="col-span-12 flex flex-col gap-5 lg:col-span-6">
            <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
              {store.name} · BỘ SƯU TẬP MỚI
            </p>

            <h1 className="font-display text-[40px] font-semibold leading-[1.08] tracking-[-0.02em] text-foreground sm:text-[52px]">
              {heroTitle}
            </h1>

            <p className="max-w-md text-sm leading-relaxed text-muted-foreground sm:text-base">
              {heroSubtitle}
            </p>

            {/* Max 1 Filled Primary CTA + Secondary AR Link */}
            <div className="flex flex-wrap items-center gap-5 pt-2">
              <a href="#catalog-grid">
                <Button variant="primary" size="md" className="min-h-11 px-6">
                  {heroCtaLabel}
                </Button>
              </a>

              <button
                type="button"
                onClick={() => setArConsentOpen(true)}
                className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 px-2 text-sm font-medium text-accent underline underline-offset-4 transition-opacity hover:opacity-80"
              >
                <Box className="h-4 w-4" aria-hidden="true" />
                <span>Thử đồ AR (quần áo)</span>
              </button>
            </div>
          </div>

          <div className="col-span-12 grid grid-cols-12 gap-4 lg:col-span-6">
            <div className="relative col-span-8 aspect-[3/4] overflow-hidden rounded-[8px] border border-border bg-surface">
              <Image
                src={heroImageUrl}
                alt={`Lookbook ${store.name}`}
                fill
                priority
                sizes="(max-width: 1024px) 66vw, 33vw"
                className="object-cover object-center"
              />
            </div>

            <div className="col-span-4 flex flex-col gap-4">
              <Link
                href={
                  leadTopProduct
                    ? `/s/${store.slug}/products/${leadTopProduct.slug}`
                    : `/s/${store.slug}/products?category=ao`
                }
                className="group relative flex-1 overflow-hidden rounded-[6px] border border-border bg-surface"
              >
                <Image
                  src={leadTopProduct?.primaryImage ?? '/images/storefront/product-linen-shirt.jpg'}
                  alt={leadTopProduct?.name ?? 'Áo sơ mi Linen'}
                  fill
                  sizes="(max-width: 1024px) 33vw, 18vw"
                  className="object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
                />
                <span className="absolute left-2 top-2 rounded-[4px] bg-accent px-1.5 py-0.5 font-mono text-[11px] text-accent-foreground">
                  AR
                </span>
              </Link>

              <Link
                href={
                  leadAccessoryProduct
                    ? `/s/${store.slug}/products/${leadAccessoryProduct.slug}`
                    : `/s/${store.slug}/products?category=trang-suc-dong-ho`
                }
                className="group relative flex-1 overflow-hidden rounded-[6px] border border-border bg-surface"
              >
                <Image
                  src={
                    leadAccessoryProduct?.primaryImage ??
                    '/images/storefront/product-watch-jewelry.jpg'
                  }
                  alt={leadAccessoryProduct?.name ?? 'Phụ kiện tối giản'}
                  fill
                  sizes="(max-width: 1024px) 33vw, 18vw"
                  className="object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
                />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 05-Category Multi-Department Catalog Grid */}
      <section
        id="catalog-grid"
        className="mx-auto w-full max-w-[1280px] px-4 py-12 sm:px-6 sm:py-16 lg:px-8"
      >
        <div className="mb-8 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-semibold tracking-[-0.015em] text-foreground sm:text-[28px]">
              Danh mục sản phẩm
            </h2>
            <p className="text-xs text-muted-foreground">
              {dataSource === 'api'
                ? 'Đồng bộ trực tiếp từ cơ sở dữ liệu cửa hàng'
                : '05 ngành hàng thời trang · AR & VTON chỉ hiển thị cho sản phẩm quần áo'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Bộ lọc nhanh">
            <Button
              variant={selectedCategory === 'all' ? 'primary' : 'outline'}
              size="sm"
              onClick={() => setSelectedCategory('all')}
              className="rounded-full"
            >
              Tất cả
            </Button>
            {categories.map((cat) => (
              <Button
                key={cat.id}
                variant={selectedCategory === cat.slug ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setSelectedCategory(cat.slug)}
                className="rounded-full"
              >
                {cat.name}
              </Button>
            ))}
            <Button
              variant={onlyArReady ? 'accent' : 'outline'}
              size="sm"
              onClick={() => setOnlyArReady((prev) => !prev)}
              className="rounded-full"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Hỗ trợ AR</span>
            </Button>
            <Link
              href={`/s/${store.slug}/products`}
              className="ml-1 hidden text-sm text-muted-foreground underline underline-offset-4 transition-colors hover:text-foreground sm:inline-block"
            >
              Tìm kiếm kép
            </Link>
          </div>
        </div>

        {previewState === 'loading' ? (
          <ProductGridSkeleton count={8} />
        ) : previewState === 'empty' || filteredProducts.length === 0 ? (
          <EmptyState
            title="Chưa tìm thấy sản phẩm phù hợp"
            description="Không có sản phẩm nào khớp với bộ lọc hiện tại. Hãy xóa bộ lọc để xem toàn bộ bộ sưu tập của cửa hàng."
            action={
              <Button
                variant="outline"
                onClick={() => {
                  setSelectedCategory('all');
                  setOnlyArReady(false);
                }}
              >
                Xem tất cả sản phẩm
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-2 items-stretch gap-4 sm:grid-cols-3 sm:gap-6 lg:grid-cols-4">
            {filteredProducts.map((product) => (
              <ProductCard key={product.id} tenantSlug={store.slug} product={product} />
            ))}
          </div>
        )}
      </section>

      {/* AI Stylist Editorial Section */}
      <section id="phoi-do" className="border-t border-border bg-surface-subtle">
        <div className="mx-auto grid max-w-[1280px] grid-cols-1 items-center gap-8 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-16">
          <div className="lg:col-span-6">
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[8px] border border-border bg-surface">
              <Image
                src="/images/storefront/ai-outfit-lookbook.jpg"
                alt="Gợi ý phối đồ trọn bộ bằng AI Stylist"
                fill
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover object-center"
              />
            </div>
          </div>

          <div className="flex flex-col items-start gap-5 lg:col-span-6 lg:pl-4">
            <span className="inline-flex items-center gap-1.5 rounded-[4px] bg-accent px-2.5 py-1 font-mono text-xs text-accent-foreground">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>AI STYLIST</span>
            </span>

            <h2 className="font-display text-2xl font-semibold leading-snug text-foreground sm:text-3xl">
              Gợi ý phối đồ trọn bộ bằng AI
            </h2>

            <p className="max-w-prose text-sm leading-relaxed text-muted-foreground sm:text-base">
              Mô tả dịp mặc, ngân sách hoặc tìm kiếm bằng hình ảnh (FashionCLIP) — trợ lý AI tự
              động đối chiếu tồn kho thực tế và gợi ý set đồ gồm quần áo, giày dép, túi xách, đồng
              hồ &amp; trang sức kèm trích dẫn chính sách đổi size minh bạch.
            </p>

            <Link href={`/s/${store.slug}/products`}>
              <Button variant="accent" size="md" className="min-h-11 px-5">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>Mở AI Stylist &amp; Tìm kiếm kép</span>
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Consent 2 Modal triggered BEFORE opening AR Camera */}
      <ArCameraConsentModal
        tenantSlug={store.slug}
        open={arConsentOpen}
        onClose={() => setArConsentOpen(false)}
        onGranted={() => {
          setArConsentOpen(false);
          router.push(`/s/${store.slug}/tryon/ar`);
        }}
      />
    </div>
  );
}
