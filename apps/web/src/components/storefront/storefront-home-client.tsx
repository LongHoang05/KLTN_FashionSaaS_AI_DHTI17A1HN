'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Camera, RefreshCcw, ShieldCheck, Sparkles, Truck } from 'lucide-react';
import { ArCameraConsentModal } from '@/components/consent';
import {
  AuthQuotaGuardBanner,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorFallbackState,
  ProductGridSkeleton,
} from '@/components/ui';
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
      if (onlyArReady && !item.arReady) {
        return false;
      }
      return true;
    });
  }, [products, selectedCategory, onlyArReady]);

  if (previewState === 'suspended') {
    return (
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
    );
  }

  const heroTitle =
    store.themeConfig.hero_title ??
    (store.preset === 'street-vibe'
      ? 'DROP MỚI · STREETWEAR OVERSIZE CÁ TÍNH'
      : 'Tối giản tinh tế cho ngày công sở hiện đại');
  const heroSubtitle =
    store.themeConfig.hero_subtitle ??
    'Thử đồ nhanh bằng AR 100% cục bộ trên trình duyệt và nhận gợi ý phối đồ theo phong cách cửa hàng.';
  const heroCtaLabel = store.themeConfig.hero_cta_label ?? 'Khám phá BST Mới';

  return (
    <div className="space-y-8">
      {/* Error / Offline Fallback state banner */}
      {previewState === 'error' || dataSource === 'seed' ? (
        <ErrorFallbackState
          code={previewState === 'error' ? 'API_UNAVAILABLE' : 'LOCAL_SEED_FALLBACK'}
          title={
            previewState === 'error'
              ? 'Không thể kết nối máy chủ danh mục'
              : 'Đang hiển thị dữ liệu mẫu chuẩn của cửa hàng'
          }
          description={
            previewState === 'error'
              ? 'Hệ thống đã tự động chuyển sang chế độ xem an toàn. Vui lòng thử tải lại khi API sẵn sàng.'
              : 'API cục bộ chưa chạy hoặc chưa kết nối PostgreSQL; Storefront tự động hiển thị danh mục seed chuẩn của Shop A/B để bạn kiểm tra giao diện.'
          }
          action={
            <Button variant="outline" size="sm" onClick={() => router.refresh()}>
              <RefreshCcw className="h-4 w-4" />
              <span>Thử tải lại</span>
            </Button>
          }
        />
      ) : null}

      {/* Hero Banner driven by tenant theme_config JSONB — MAX 1 Primary CTA */}
      <section className="rounded-lg border border-border bg-surface-subtle p-6 sm:p-10">
        <div className="max-w-2xl space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="accent">
              <Sparkles className="h-3 w-3" />
              {store.preset === 'street-vibe' ? 'Street Vibe Preset' : 'Urban Basic Preset'}
            </Badge>
            <Badge variant="outline">AR 100% cục bộ</Badge>
          </div>

          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {heroTitle}
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
            {heroSubtitle}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <a href="#catalog-grid">
              <Button variant="primary" size="lg">
                <span>{heroCtaLabel}</span>
                <ArrowRight className="h-4 w-4" />
              </Button>
            </a>

            <Button variant="outline" size="lg" onClick={() => setArConsentOpen(true)}>
              <Camera className="h-4 w-4 text-accent" />
              <span>Thử đồ AR ngay</span>
            </Button>
          </div>
        </div>
      </section>

      {/* Filter Bar & Product Grid */}
      <section id="catalog-grid" className="space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-foreground sm:text-xl">
              {store.preset === 'street-vibe' ? 'Drop mới & Bán chạy' : 'Sản phẩm mới & Nổi bật'}
            </h2>
            <p className="text-xs text-muted-foreground">
              Hiển thị {filteredProducts.length} sản phẩm đang mở bán tại {store.name}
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
          </div>
        </div>

        {/* Loading State Preview OR Empty State OR Responsive 2/3/4-col Grid */}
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
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {filteredProducts.map((product) => (
              <ProductCard key={product.id} tenantSlug={store.slug} product={product} />
            ))}
          </div>
        )}
      </section>

      {/* Policy Highlights Strip */}
      <section aria-label="Chính sách cửa hàng" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="flex items-start gap-3 p-4">
          <Truck className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
          <div>
            <p className="text-sm font-semibold text-foreground">Giao hàng & Đổi size</p>
            <p className="mt-0.5 text-xs text-muted-foreground">{store.shippingPolicyNote}</p>
          </div>
        </Card>

        <Card className="flex items-start gap-3 p-4">
          <Camera className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
          <div>
            <p className="text-sm font-semibold text-foreground">Thử đồ AR an toàn</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Chạy 100% cục bộ bằng MediaPipe WASM, không tải video lên máy chủ.
            </p>
          </div>
        </Card>

        <Card className="flex items-start gap-3 p-4">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
          <div>
            <p className="text-sm font-semibold text-foreground">Thanh toán VietQR</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Giữ kho 15 phút & xác nhận chuyển khoản tự động qua SePay.
            </p>
          </div>
        </Card>
      </section>

      {/* Consent 2 Modal triggered BEFORE navigating to AR Try-On */}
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
