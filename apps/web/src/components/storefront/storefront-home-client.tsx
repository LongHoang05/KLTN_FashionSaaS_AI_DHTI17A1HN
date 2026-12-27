'use client';

import { useMemo, useState } from 'react';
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
import type {
  StoreConfig,
  StorefrontCategory,
  StorefrontProductSummary,
} from '@/lib/storefront-types';
import { ProductArtwork } from './product-artwork';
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

  const isStreet = store.preset === 'street-vibe';

  const filteredProducts = useMemo(() => {
    return products.filter((item) => {
      if (selectedCategory !== 'all' && item.category.slug !== selectedCategory) {
        return false;
      }
      if (onlyArReady && !item.arReady) {
        return false;
      }
      return true;
    });
  }, [products, selectedCategory, onlyArReady]);

  if (previewState === 'suspended') {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-8">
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

  const heroEyebrow = isStreet ? 'DROP 04 · STREET VIBE' : 'BST THU ĐÔNG · URBAN BASIC';
  const heroTitle =
    store.themeConfig.hero_title ??
    (isStreet ? 'Phom rộng. Đậm chất phố.' : 'Tối giản cho ngày làm việc.');
  const heroSubtitle =
    store.themeConfig.hero_subtitle ??
    (isStreet
      ? 'Cotton nỉ 420gsm định hình phom boxy kết hợp túi hộp đa năng — cùng kiến trúc đa gian hàng, thay đổi toàn bộ diện mạo qua Theme Engine.'
      : 'Chất liệu linen và len pha thoáng nhẹ, phom dáng chuẩn mực cho nhịp sống công sở hiện đại.');
  const heroCtaLabel =
    store.themeConfig.hero_cta_label ?? (isStreet ? 'Khám phá Drop mới' : 'Khám phá BST mới');

  const leadTopProduct = products.find((p) => p.garmentCategory === 'TOP') ?? products[0];
  const leadBottomProduct = products.find((p) => p.garmentCategory === 'BOTTOM') ?? products[1];

  return (
    <div className="flex flex-col">
      {/* Error / Fallback State (explicitly triggered on ?state=error) */}
      {previewState === 'error' ? (
        <div className="mx-auto w-full max-w-7xl px-4 pt-6 sm:px-8">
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

      {/* Full-bleed ~540px Editorial Hero (Matches Stitch SCR-03 & SCR-03B) */}
      <section className="relative w-full overflow-hidden border-b border-border bg-surface-subtle">
        <div className="mx-auto grid min-h-[460px] max-w-7xl grid-cols-12 items-center gap-8 px-4 py-12 sm:min-h-[540px] sm:px-8 lg:py-16">
          {/* Left Editorial Typography Column */}
          <div className="col-span-12 flex flex-col gap-5 lg:col-span-6">
            {isStreet ? (
              <p className="w-fit rounded-sm bg-accent px-2.5 py-1 font-mono text-xs uppercase tracking-widest text-accent-foreground">
                {heroEyebrow}
              </p>
            ) : (
              <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
                {heroEyebrow}
              </p>
            )}

            <h1
              className={
                isStreet
                  ? 'font-display text-3xl font-bold uppercase leading-tight tracking-tight text-foreground sm:text-5xl'
                  : 'font-display text-3xl font-semibold leading-tight tracking-tight text-foreground sm:text-4xl'
              }
            >
              {heroTitle}
            </h1>

            <p className="max-w-md text-sm leading-relaxed text-muted-foreground sm:text-base">
              {heroSubtitle}
            </p>

            {/* Max 1 Primary CTA + Tertiary AR Link */}
            <div className="flex flex-wrap items-center gap-5 pt-2">
              <a href="#catalog-grid">
                <Button variant={isStreet ? 'accent' : 'primary'} size="md" className="px-6">
                  {heroCtaLabel}
                </Button>
              </a>

              <button
                type="button"
                onClick={() => setArConsentOpen(true)}
                className={`inline-flex min-h-11 cursor-pointer items-center gap-1.5 px-2 text-sm font-medium underline underline-offset-4 transition-opacity hover:opacity-80 ${
                  isStreet ? 'text-foreground' : 'text-accent'
                }`}
              >
                <Box className="h-4 w-4" aria-hidden="true" />
                <span>Thử đồ AR ngay</span>
              </button>
            </div>
          </div>

          {/* Right Lookbook Diptych Showcase */}
          <div className="col-span-12 grid grid-cols-2 gap-4 lg:col-span-6">
            <Link
              href={
                leadTopProduct
                  ? `/s/${store.slug}/products/${leadTopProduct.slug}`
                  : `/s/${store.slug}`
              }
              className="group relative aspect-[3/4] overflow-hidden rounded-md border border-border bg-surface"
            >
              <ProductArtwork
                name={leadTopProduct?.name ?? 'Lookbook Top'}
                garmentCategory="TOP"
                imageSrc={leadTopProduct?.primaryImage}
                colorHex={leadTopProduct?.colors[0]?.hex ?? (isStreet ? '#18181B' : '#F5F2EB')}
                subCategory={isStreet ? 'hoodie' : 'so_mi'}
                priority
                className="transition-transform duration-300 group-hover:scale-[1.02]"
              />
              <span className="absolute left-3 top-3 rounded-sm bg-accent px-2 py-0.5 font-mono text-xs text-accent-foreground">
                AR
              </span>
              <div className="absolute inset-x-0 bottom-0 border-t border-border/70 bg-surface/90 px-3 py-2 backdrop-blur-xs">
                <p className="truncate text-xs font-medium text-foreground">
                  {leadTopProduct?.name ?? 'Lookbook 01'}
                </p>
              </div>
            </Link>

            <Link
              href={
                leadBottomProduct
                  ? `/s/${store.slug}/products/${leadBottomProduct.slug}`
                  : `/s/${store.slug}`
              }
              className="group relative mt-6 aspect-[3/4] overflow-hidden rounded-md border border-border bg-surface sm:mt-8"
            >
              <ProductArtwork
                name={leadBottomProduct?.name ?? 'Lookbook Bottom'}
                garmentCategory="BOTTOM"
                imageSrc={leadBottomProduct?.primaryImage}
                colorHex={leadBottomProduct?.colors[0]?.hex ?? (isStreet ? '#1A202C' : '#D6C4A8')}
                className="transition-transform duration-300 group-hover:scale-[1.02]"
              />
              <div className="absolute inset-x-0 bottom-0 border-t border-border/70 bg-surface/90 px-3 py-2 backdrop-blur-xs">
                <p className="truncate text-xs font-medium text-foreground">
                  {leadBottomProduct?.name ?? 'Lookbook 02'}
                </p>
              </div>
            </Link>
          </div>
        </div>
      </section>

      {/* 4-Column Editorial Lookbook Grid ("Mới về" / "Drop mới") */}
      <section id="catalog-grid" className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-8 sm:py-16">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <h2
              className={
                isStreet
                  ? 'font-display text-2xl font-bold uppercase tracking-tight text-foreground'
                  : 'font-display text-2xl font-semibold tracking-tight text-foreground'
              }
            >
              {isStreet ? 'Drop mới' : 'Mới về'}
            </h2>
            <p className="font-mono text-xs text-muted-foreground">
              {isStreet
                ? 'TENANT THEME: STREET-VIBE-DARK'
                : dataSource === 'api'
                  ? 'ĐỒNG BỘ TRỰC TIẾP TỪ POSTGRESQL RLS'
                  : 'TENANT THEME: URBAN-BASIC-LIGHT'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Bộ lọc nhanh">
            <Button
              variant={selectedCategory === 'all' ? 'accent' : 'outline'}
              size="sm"
              onClick={() => setSelectedCategory('all')}
              className="rounded-full"
            >
              Tất cả
            </Button>
            {categories.map((cat) => (
              <Button
                key={cat.id}
                variant={selectedCategory === cat.slug ? 'accent' : 'outline'}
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
              <Sparkles className="h-3.5 w-3.5" />
              <span>Chỉ mẫu có AR</span>
            </Button>
            <Link
              href={`/s/${store.slug}/products`}
              className="ml-1 hidden text-sm text-muted-foreground underline underline-offset-4 transition-colors hover:text-foreground lg:inline-block"
            >
              Xem tất cả
            </Link>
          </div>
        </div>

        {previewState === 'loading' ? (
          <ProductGridSkeleton count={4} />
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

      {/* 2-Column Editorial "Gợi ý phối đồ bằng AI" Showcase (Matches Stitch SCR-03) */}
      <section id="phoi-do" className="border-t border-border bg-surface-subtle">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-8 px-4 py-14 sm:px-8 lg:grid-cols-12 lg:gap-12 lg:py-16">
          <div className="lg:col-span-6">
            <div className="grid aspect-[4/3] w-full grid-cols-2 gap-3 overflow-hidden rounded-lg border border-border bg-surface p-4">
              <div className="relative overflow-hidden rounded-sm border border-border/70">
                <ProductArtwork
                  name="Áo gợi ý phối đồ AI"
                  garmentCategory="TOP"
                  imageSrc={leadTopProduct?.primaryImage}
                  colorHex={leadTopProduct?.colors[0]?.hex ?? (isStreet ? '#18181B' : '#F5F2EB')}
                  subCategory={isStreet ? 'hoodie' : 'so_mi'}
                />
                <span className="absolute bottom-2 left-2 rounded-sm bg-surface/90 px-2 py-0.5 font-mono text-[11px] text-foreground">
                  TOP · 96% match
                </span>
              </div>
              <div className="relative overflow-hidden rounded-sm border border-border/70">
                <ProductArtwork
                  name="Quần gợi ý phối đồ AI"
                  garmentCategory="BOTTOM"
                  imageSrc={leadBottomProduct?.primaryImage}
                  colorHex={leadBottomProduct?.colors[0]?.hex ?? (isStreet ? '#1A202C' : '#D6C4A8')}
                />
                <span className="absolute bottom-2 left-2 rounded-sm bg-surface/90 px-2 py-0.5 font-mono text-[11px] text-foreground">
                  BOTTOM · Còn tồn
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col items-start gap-5 lg:col-span-6 lg:pl-4">
            <span className="inline-flex items-center gap-1.5 rounded-sm bg-accent px-2.5 py-1 font-mono text-xs text-accent-foreground">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>AI STYLIST</span>
            </span>

            <h2 className="font-display text-2xl font-semibold leading-snug text-foreground sm:text-3xl">
              Gợi ý phối đồ bằng AI
            </h2>

            <p className="max-w-prose text-sm leading-relaxed text-muted-foreground sm:text-base">
              Mô tả dịp mặc, ngân sách hoặc phong cách mong muốn — trợ lý AI tự động đối chiếu tồn
              kho thực tế và đề xuất set đồ hoàn chỉnh kèm chính sách đổi size minh bạch.
            </p>

            <Link href={`/s/${store.slug}/products`}>
              <Button variant="accent" size="md" className="px-5">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>Mở AI Stylist</span>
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
