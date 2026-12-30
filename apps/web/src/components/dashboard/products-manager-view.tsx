'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import Image from 'next/image';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FolderPlus,
  ImageOff,
  Layers,
  Plus,
  RefreshCcw,
  Search,
  Sparkles,
} from 'lucide-react';
import {
  Button,
  EmptyState,
  ErrorFallbackState,
  Input,
  Modal,
  Skeleton,
} from '@/components/ui';
import { formatVnd } from '@/lib/format';
import { cn } from '@/lib/utils';
import { merchantFetch } from './dashboard-api';
import { useDashboardSession } from './dashboard-context';

interface CategoryItem {
  id: string;
  slug: string;
  name: string;
  parentId: string | null;
  sortOrder: number;
}

interface ProductImageRow {
  id: string;
  storagePath: string;
  isPrimary: boolean;
  isTryonReady: boolean;
  laplacianScore: number | null;
  brightnessYv: number | null;
  poseOk: boolean | null;
}

interface ProductVariantRow {
  id: string;
  sku: string;
  colorName: string;
  colorHex: string | null;
  size: string;
  priceVnd: number;
  onHandQty: number;
  reservedQty: number;
  lowStockThreshold?: number;
}

interface MerchantProductRow {
  id: string;
  slug: string;
  name: string;
  description: string;
  garmentCategory: 'TOP' | 'BOTTOM' | 'ONE_PIECE' | 'OTHER';
  colorFamily: string;
  fitType: string;
  status: string;
  embeddingStatus?: 'PENDING_SYNC' | 'SYNCED' | 'SYNC_FAILED' | string;
  isTryonReady: boolean;
  attributes: Record<string, unknown>;
  sizeChartJson: Record<string, { h?: [number, number]; w?: [number, number] }>;
  category: { id: string; slug: string; name: string };
  variants: ProductVariantRow[];
  images: ProductImageRow[];
}

type TryonFilter = 'ALL' | 'TRYON' | 'NON_TRYON';
type EmbeddingFilter = 'ALL' | 'SYNCED' | 'PENDING';

const PAGE_SIZE = 6;

function resolveSupportsTryon(product: MerchantProductRow): boolean {
  if (typeof product.attributes?.supports_tryon === 'boolean') {
    return product.attributes.supports_tryon;
  }
  return product.garmentCategory !== 'OTHER';
}

function resolveImageUrl(src: string | null | undefined): string | null {
  if (!src) return null;
  if (src.startsWith('http://') || src.startsWith('https://') || src.startsWith('/images/')) {
    return src;
  }
  return null;
}

function ProductThumb({ src, alt, className }: { src: string | null | undefined; alt: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  const resolved = resolveImageUrl(src);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (resolved && !failed) {
    return (
      <div
        className={cn(
          'relative overflow-hidden rounded-[4px] border border-border bg-surface-subtle shrink-0',
          className,
        )}
      >
        <Image
          src={resolved}
          alt={alt}
          fill
          sizes="180px"
          className="object-cover object-center"
          onError={() => setFailed(true)}
        />
      </div>
    );
  }

  return (
    <div
      className={cn(
        'flex items-center justify-center rounded-[4px] border border-border bg-surface-subtle text-muted-foreground shrink-0',
        className,
      )}
      aria-label={alt}
    >
      <ImageOff className="h-4 w-4 opacity-50" aria-hidden="true" />
    </div>
  );
}

export function ProductsManagerView() {
  const session = useDashboardSession();
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [products, setProducts] = useState<MerchantProductRow[]>([]);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  // Filters & Pagination (Matches Stitch SCR-13)
  const [activeCategorySlug, setActiveCategorySlug] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [tryonFilter, setTryonFilter] = useState<TryonFilter>('ALL');
  const [embeddingFilter, setEmbeddingFilter] = useState<EmbeddingFilter>('ALL');
  const [page, setPage] = useState(1);

  // Modals
  const [createOpen, setCreateOpen] = useState(false);
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [variantOpen, setVariantOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [togglingTryon, setTogglingTryon] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Create Product form state
  const [prodName, setProdName] = useState('');
  const [prodSlug, setProdSlug] = useState('');
  const [prodCategoryId, setProdCategoryId] = useState('');
  const [prodGarmentCat, setProdGarmentCat] = useState<'TOP' | 'BOTTOM' | 'ONE_PIECE' | 'OTHER'>('TOP');
  const [prodSupportsTryon, setProdSupportsTryon] = useState(true);
  const [prodSku, setProdSku] = useState('');
  const [prodColor, setProdColor] = useState('Trắng ngà');
  const [prodColorHex, setProdColorHex] = useState('#F8FAFC');
  const [prodSize, setProdSize] = useState('M');
  const [prodPrice, setProdPrice] = useState('390000');
  const [prodQty, setProdQty] = useState('10');

  // Create Category form state
  const [catName, setCatName] = useState('');
  const [catSlug, setCatSlug] = useState('');

  // Add Variant form state
  const [varSku, setVarSku] = useState('');
  const [varColor, setVarColor] = useState('Đen');
  const [varColorHex, setVarColorHex] = useState('#18181B');
  const [varSize, setVarSize] = useState('L');
  const [varPrice, setVarPrice] = useState('420000');
  const [varQty, setVarQty] = useState('8');

  const loadData = useCallback(
    async (silent = false) => {
      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);
      try {
        const [cats, prods] = await Promise.all([
          merchantFetch<CategoryItem[]>('/merchant/categories', {
            tenantId: session.tenantId,
            accessToken: session.accessToken,
          }),
          merchantFetch<MerchantProductRow[]>('/merchant/products', {
            tenantId: session.tenantId,
            accessToken: session.accessToken,
          }),
        ]);
        setCategories(cats);
        setProducts(prods);
        setProdCategoryId((prev) => prev || (cats[0]?.id ?? ''));
        setSelectedProductId((prev) =>
          prev && prods.some((p) => p.id === prev) ? prev : (prods[0]?.id ?? null),
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Không thể tải danh sách sản phẩm.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [session.tenantId, session.accessToken],
  );

  useEffect(() => {
    void loadData(false);
  }, [loadData]);

  // Category pill counts
  const categoryPills = useMemo(() => {
    const countBySlug = new Map<string, number>();
    for (const p of products) {
      const slug = p.category?.slug ?? 'khac';
      countBySlug.set(slug, (countBySlug.get(slug) ?? 0) + 1);
    }

    const base = categories.map((cat) => ({
      slug: cat.slug,
      name: cat.name,
      count: countBySlug.get(cat.slug) ?? 0,
    }));

    // Include any product category not in categories list just in case
    for (const p of products) {
      if (p.category && !base.some((b) => b.slug === p.category.slug)) {
        base.push({
          slug: p.category.slug,
          name: p.category.name,
          count: countBySlug.get(p.category.slug) ?? 0,
        });
      }
    }
    return base;
  }, [categories, products]);

  // Filtered list
  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((product) => {
      if (activeCategorySlug !== 'ALL' && product.category?.slug !== activeCategorySlug) {
        return false;
      }

      const supportsTryon = resolveSupportsTryon(product);
      if (tryonFilter === 'TRYON' && !supportsTryon) return false;
      if (tryonFilter === 'NON_TRYON' && supportsTryon) return false;

      const emb = product.embeddingStatus ?? 'SYNCED';
      if (embeddingFilter === 'SYNCED' && emb !== 'SYNCED') return false;
      if (embeddingFilter === 'PENDING' && emb === 'SYNCED') return false;

      if (q) {
        const matchName = product.name.toLowerCase().includes(q);
        const matchSlug = product.slug.toLowerCase().includes(q);
        const matchCat = product.category?.name.toLowerCase().includes(q);
        const matchSku = product.variants.some((v) => v.sku.toLowerCase().includes(q));
        if (!matchName && !matchSlug && !matchCat && !matchSku) return false;
      }

      return true;
    });
  }, [products, activeCategorySlug, tryonFilter, embeddingFilter, searchQuery]);

  // Reset page when filters change
  useEffect(() => {
    setPage(1);
  }, [activeCategorySlug, searchQuery, tryonFilter, embeddingFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedProducts = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredProducts.slice(start, start + PAGE_SIZE);
  }, [filteredProducts, safePage]);

  const selectedProduct =
    products.find((p) => p.id === selectedProductId) ??
    paginatedProducts[0] ??
    filteredProducts[0] ??
    null;

  const primaryImage =
    selectedProduct?.images.find((img) => img.isPrimary) ?? selectedProduct?.images[0] ?? null;
  const selectedSupportsTryon = selectedProduct ? resolveSupportsTryon(selectedProduct) : false;
  const selectedPrimarySku = selectedProduct?.variants[0]?.sku ?? selectedProduct?.slug ?? '';
  const selectedEmbStatus = selectedProduct?.embeddingStatus ?? 'SYNCED';

  const laplacianScore = primaryImage?.laplacianScore ?? null;
  const brightnessYv = primaryImage?.brightnessYv ?? null;
  const poseOk = primaryImage?.poseOk ?? null;
  const isLaplacianOk = laplacianScore !== null && laplacianScore >= 80;
  const isBrightnessOk = brightnessYv !== null && brightnessYv >= 55 && brightnessYv <= 220;
  const isMediaPassed = Boolean(
    selectedProduct &&
      selectedSupportsTryon &&
      (selectedProduct.isTryonReady || (isLaplacianOk && isBrightnessOk && poseOk)),
  );

  async function handleCreateCategory(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      await merchantFetch('/merchant/categories', {
        tenantId: session.tenantId,
        accessToken: session.accessToken,
        method: 'POST',
        body: { name: catName.trim(), slug: catSlug.trim().toLowerCase() },
      });
      setCatName('');
      setCatSlug('');
      setCategoryOpen(false);
      setActionNotice('Đã tạo danh mục mới.');
      await loadData(true);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Không thể tạo danh mục.');
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateProduct(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      await merchantFetch('/merchant/products', {
        tenantId: session.tenantId,
        accessToken: session.accessToken,
        method: 'POST',
        body: {
          categoryId: prodCategoryId || categories[0]?.id,
          name: prodName.trim(),
          slug: prodSlug.trim().toLowerCase(),
          garmentCategory: prodGarmentCat,
          status: 'ACTIVE',
          attributes: { supports_tryon: prodSupportsTryon },
          sizeChartJson: prodSupportsTryon
            ? {
                S: { h: [155, 164], w: [45, 53] },
                M: { h: [162, 170], w: [52, 61] },
                L: { h: [168, 176], w: [60, 70] },
                XL: { h: [174, 182], w: [69, 80] },
              }
            : {},
          variants: [
            {
              sku: prodSku.trim().toUpperCase(),
              colorName: prodColor.trim(),
              colorHex: prodColorHex,
              size: prodSize.trim().toUpperCase(),
              priceVnd: Number(prodPrice),
              onHandQty: Number(prodQty),
            },
          ],
        },
      });
      setProdName('');
      setProdSlug('');
      setProdSku('');
      setCreateOpen(false);
      setActionNotice('Đã thêm sản phẩm mới thành công.');
      await loadData(true);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Không thể tạo sản phẩm mới.');
    } finally {
      setSaving(false);
    }
  }

  async function handleAddVariant(event: FormEvent) {
    event.preventDefault();
    if (!selectedProduct) return;
    setSaving(true);
    setFormError(null);
    try {
      await merchantFetch(`/merchant/products/${selectedProduct.id}/variants`, {
        tenantId: session.tenantId,
        accessToken: session.accessToken,
        method: 'POST',
        body: {
          sku: varSku.trim().toUpperCase(),
          colorName: varColor.trim(),
          colorHex: varColorHex,
          size: varSize.trim().toUpperCase(),
          priceVnd: Number(varPrice),
          onHandQty: Number(varQty),
        },
      });
      setVarSku('');
      setVariantOpen(false);
      setActionNotice(`Đã thêm biến thể SKU cho "${selectedProduct.name}".`);
      await loadData(true);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Không thể thêm biến thể SKU.');
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleSupportsTryon(product: MerchantProductRow) {
    const nextValue = !resolveSupportsTryon(product);
    setTogglingTryon(true);
    try {
      await merchantFetch(`/merchant/products/${product.id}`, {
        tenantId: session.tenantId,
        accessToken: session.accessToken,
        method: 'PATCH',
        body: {
          attributes: { ...(product.attributes ?? {}), supports_tryon: nextValue },
        },
      });
      setActionNotice(
        nextValue
          ? `Đã bật chế độ Thử đồ AR/VTON cho "${product.name}".`
          : `Đã ẩn chế độ Thử đồ ảo cho "${product.name}".`,
      );
      await loadData(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật cờ supports_tryon.');
    } finally {
      setTogglingTryon(false);
    }
  }

  if (loading) {
    return (
      <div className="flex flex-col gap-6 xl:flex-row">
        <div className="flex-1 space-y-5">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-96 w-full" />
        </div>
        <Skeleton className="h-[540px] w-full xl:w-[340px]" />
      </div>
    );
  }

  if (error) {
    return (
      <ErrorFallbackState
        code="PRODUCTS_LOAD_FAILED"
        title="Không thể tải danh mục sản phẩm"
        description={error}
        action={
          <Button variant="outline" size="sm" onClick={() => void loadData(false)}>
            <RefreshCcw className="h-4 w-4" />
            <span>Thử lại</span>
          </Button>
        }
      />
    );
  }

  const startIdx = filteredProducts.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const endIdx = Math.min(safePage * PAGE_SIZE, filteredProducts.length);

  return (
    <div className="flex flex-col gap-5 xl:flex-row xl:items-start">
      {/* Main Column: Topbar, Category Filter Bar, Search/Selects, Product Table + Pagination */}
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        {/* Topbar (Matches Stitch SCR-13) */}
        <header className="flex flex-wrap items-end justify-between gap-3 border-b border-border pb-4">
          <div className="min-w-0">
            <p className="mb-0.5 font-mono text-[11px] text-muted-foreground">
              Quản trị cửa hàng /{' '}
              <span className="font-medium text-foreground">Sản phẩm &amp; Media</span>
            </p>
            <h1 className="text-xl font-semibold tracking-tight text-foreground">
              Quản lý Sản phẩm &amp; Ảnh Thử đồ AI
            </h1>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => void loadData(true)}
              disabled={refreshing}
              aria-label="Làm mới danh sách sản phẩm"
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border border-border bg-surface text-foreground transition-colors hover:bg-surface-subtle disabled:opacity-50"
            >
              <RefreshCcw className={cn('h-4 w-4', refreshing && 'animate-spin')} />
            </button>
            <button
              type="button"
              onClick={() => {
                setFormError(null);
                setCategoryOpen(true);
              }}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border border-border bg-surface px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-subtle"
            >
              <FolderPlus className="h-3.5 w-3.5 text-muted-foreground" />
              <span>Danh mục</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setFormError(null);
                setCreateOpen(true);
              }}
              className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90"
            >
              <Plus className="h-4 w-4" />
              <span>Thêm sản phẩm</span>
            </button>
          </div>
        </header>

        {actionNotice ? (
          <div
            role="status"
            className="flex items-center justify-between gap-3 rounded-md border border-accent/30 bg-accent/10 px-3.5 py-2.5 text-xs font-medium text-accent"
          >
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {actionNotice}
            </span>
            <button
              type="button"
              onClick={() => setActionNotice(null)}
              className="cursor-pointer text-xs underline underline-offset-2 opacity-80 hover:opacity-100"
            >
              Đóng
            </button>
          </div>
        ) : null}

        {/* 5-Category Filter Pills + Search & Filters (Matches Stitch SCR-13) */}
        <section aria-label="Bộ lọc sản phẩm" className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveCategorySlug('ALL')}
              className={cn(
                'cursor-pointer whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs transition-colors',
                activeCategorySlug === 'ALL'
                  ? 'bg-primary font-medium text-primary-foreground'
                  : 'border border-border bg-surface-subtle text-foreground hover:border-primary',
              )}
            >
              Tất cả ({products.length})
            </button>
            {categoryPills.map((pill) => {
              const active = activeCategorySlug === pill.slug;
              return (
                <button
                  key={pill.slug}
                  type="button"
                  onClick={() => setActiveCategorySlug(pill.slug)}
                  className={cn(
                    'cursor-pointer whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs transition-colors',
                    active
                      ? 'bg-primary font-medium text-primary-foreground'
                      : 'border border-border bg-surface-subtle text-foreground hover:border-primary',
                  )}
                >
                  {pill.name} ({pill.count})
                </button>
              );
            })}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="flex h-9 min-w-0 flex-1 items-center rounded-md border border-border bg-surface-subtle px-3 focus-within:border-primary focus-within:bg-surface">
              <Search className="mr-2 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm tên sản phẩm hoặc mã SKU..."
                className="w-full min-w-0 border-0 bg-transparent p-0 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-0"
              />
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <select
                aria-label="Trạng thái Try-On"
                value={tryonFilter}
                onChange={(e) => setTryonFilter(e.target.value as TryonFilter)}
                className="h-9 cursor-pointer rounded-md border border-border bg-surface-subtle px-2.5 py-0 text-xs leading-9 text-foreground focus:border-primary focus:outline-none"
              >
                <option value="ALL">Try-On: Tất cả</option>
                <option value="TRYON">Hỗ trợ AR/VTON</option>
                <option value="NON_TRYON">Phụ kiện (Ẩn Try-On)</option>
              </select>

              <select
                aria-label="Đồng bộ Vector AI"
                value={embeddingFilter}
                onChange={(e) => setEmbeddingFilter(e.target.value as EmbeddingFilter)}
                className="h-9 cursor-pointer rounded-md border border-border bg-surface-subtle px-2.5 py-0 text-xs leading-9 text-foreground focus:border-primary focus:outline-none"
              >
                <option value="ALL">Vector AI: Tất cả</option>
                <option value="SYNCED">Đã đồng bộ</option>
                <option value="PENDING">Đang đồng bộ</option>
              </select>
            </div>
          </div>
        </section>

        {/* Product Table + Pagination (Matches Stitch SCR-13) */}
        {products.length === 0 ? (
          <EmptyState
            title="Cửa hàng chưa có sản phẩm nào"
            description="Thêm sản phẩm đầu tiên kèm biến thể SKU để mở bán trên Storefront và đồng bộ tìm kiếm AI."
            action={
              <Button variant="primary" onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4" />
                <span>Thêm sản phẩm mới</span>
              </Button>
            }
          />
        ) : filteredProducts.length === 0 ? (
          <EmptyState
            title="Không tìm thấy sản phẩm phù hợp"
            description="Thử xóa từ khóa tìm kiếm hoặc đặt lại bộ lọc danh mục và trạng thái Try-On."
            action={
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setActiveCategorySlug('ALL');
                  setSearchQuery('');
                  setTryonFilter('ALL');
                  setEmbeddingFilter('ALL');
                }}
              >
                Đặt lại bộ lọc
              </Button>
            }
          />
        ) : (
          <div className="overflow-hidden rounded-lg border border-border bg-surface">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-border bg-surface-subtle font-mono text-[11px] uppercase text-muted-foreground">
                    <th className="px-3.5 py-2.5 font-medium">Sản phẩm / SKU</th>
                    <th className="px-2.5 py-2.5 font-medium">Giá / Tồn</th>
                    <th className="px-2.5 py-2.5 font-medium">Cờ Try-On</th>
                    <th className="px-3 py-2.5 font-medium">Vector AI</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border text-[13px]">
                  {paginatedProducts.map((product) => {
                    const isSelected = selectedProduct?.id === product.id;
                    const supportsTryon = resolveSupportsTryon(product);
                    const minPrice =
                      product.variants.length > 0
                        ? Math.min(...product.variants.map((v) => v.priceVnd))
                        : 0;
                    const avail = product.variants.reduce(
                      (sum, v) => sum + Math.max(0, v.onHandQty - v.reservedQty),
                      0,
                    );
                    const lowThreshold = Math.max(
                      3,
                      product.variants[0]?.lowStockThreshold ?? 5,
                    );
                    const isLowStock = avail <= lowThreshold;
                    const thumbImg =
                      product.images.find((i) => i.isPrimary)?.storagePath ??
                      product.images[0]?.storagePath ??
                      null;
                    const primarySku = product.variants[0]?.sku ?? product.slug;
                    const embStatus = product.embeddingStatus ?? 'SYNCED';

                    return (
                      <tr
                        key={product.id}
                        onClick={() => setSelectedProductId(product.id)}
                        className={cn(
                          'cursor-pointer transition-colors',
                          isSelected
                            ? 'bg-surface-subtle'
                            : 'hover:bg-surface-subtle/60',
                        )}
                      >
                        <td className="px-3.5 py-2.5">
                          <div className="flex items-center gap-2.5">
                            <ProductThumb
                              src={thumbImg}
                              alt={product.name}
                              className="h-11 w-9"
                            />
                            <div className="min-w-0 max-w-[200px] 2xl:max-w-[290px]">
                              <p className="truncate font-medium text-foreground" title={product.name}>
                                {product.name}
                              </p>
                              <p className="mt-0.5 truncate font-mono text-[11px] tabular-nums text-muted-foreground">
                                {primarySku}
                                {product.variants.length > 1
                                  ? ` (+${product.variants.length - 1})`
                                  : ''}
                                {' · '}
                                {product.category?.name ?? 'Chưa phân loại'}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-2.5 py-2.5 whitespace-nowrap font-mono tabular-nums">
                          <p className="text-xs font-medium text-foreground">
                            {formatVnd(minPrice)}
                          </p>
                          <p
                            className={cn(
                              'mt-0.5 text-[11px]',
                              isLowStock ? 'font-semibold text-danger' : 'text-muted-foreground',
                            )}
                          >
                            Còn {avail} sp
                          </p>
                        </td>
                        <td className="px-2.5 py-2.5 whitespace-nowrap">
                          {supportsTryon ? (
                            product.isTryonReady ? (
                              <span className="inline-flex items-center gap-1 rounded-[4px] bg-accent/10 px-2 py-0.5 font-mono text-[11px] font-medium text-accent">
                                <Sparkles className="h-3 w-3" aria-hidden="true" />
                                AR/VTON ✓
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-[4px] bg-warning/10 px-2 py-0.5 font-mono text-[11px] font-medium text-warning">
                                AR/VTON · Chờ
                              </span>
                            )
                          ) : (
                            <span className="inline-flex items-center rounded-[4px] border border-border bg-surface-subtle px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
                              Phụ kiện
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap font-mono text-[11px]">
                          {embStatus === 'SYNCED' ? (
                            <span className="inline-flex items-center gap-1 text-success">
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              512d/1024d
                            </span>
                          ) : embStatus === 'SYNC_FAILED' ? (
                            <span className="inline-flex items-center gap-1 text-danger">
                              <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                              Lỗi vector
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-warning">
                              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                              Chờ đồng bộ
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination Bar (Matches Stitch SCR-13) */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface-subtle px-4 py-3 font-mono text-xs text-muted-foreground">
              <span>
                Hiển thị {startIdx}–{endIdx} trên {filteredProducts.length} sản phẩm
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  aria-label="Trang trước"
                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[4px] border border-border bg-surface text-muted-foreground transition-colors hover:border-primary hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pNum) => (
                  <button
                    key={pNum}
                    type="button"
                    onClick={() => setPage(pNum)}
                    className={cn(
                      'inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[4px] text-xs transition-colors',
                      pNum === safePage
                        ? 'bg-primary font-semibold text-primary-foreground'
                        : 'border border-border bg-surface text-foreground hover:border-primary',
                    )}
                  >
                    {pNum}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  aria-label="Trang sau"
                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[4px] border border-border bg-surface text-muted-foreground transition-colors hover:border-primary hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Right Panel: MediaPipe & OpenCV Inspector (Matches Stitch SCR-13) */}
      <aside className="flex w-full shrink-0 flex-col gap-3.5 rounded-lg border border-border bg-surface-subtle p-4 xl:sticky xl:top-6 xl:w-[292px] 2xl:w-[324px]">
        {selectedProduct ? (
          <>
            {/* Inspector Header */}
            <div className="flex items-start justify-between gap-3 border-b border-border pb-4">
              <div className="min-w-0">
                <span className="block font-mono text-[11px] font-medium uppercase tracking-wide text-accent">
                  MediaPipe &amp; OpenCV Inspector
                </span>
                <h2 className="mt-0.5 truncate text-base font-semibold text-foreground">
                  {selectedPrimarySku}
                </h2>
                <p className="truncate text-xs text-muted-foreground">{selectedProduct.name}</p>
              </div>

              {selectedSupportsTryon ? (
                <span
                  className={cn(
                    'shrink-0 rounded-[4px] px-2 py-0.5 font-mono text-[11px] font-medium',
                    isMediaPassed
                      ? 'bg-accent text-accent-foreground'
                      : 'bg-warning/15 text-warning',
                  )}
                >
                  {isMediaPassed ? 'Đạt chuẩn' : 'Chờ kiểm định'}
                </span>
              ) : (
                <span className="shrink-0 rounded-[4px] border border-border bg-surface px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
                  Phụ kiện
                </span>
              )}
            </div>

            {/* Product Preview Photo + 3 Real OpenCV/MediaPipe Metrics */}
            <div className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-4">
              <ProductThumb
                src={primaryImage?.storagePath}
                alt={selectedProduct.name}
                className="mx-auto aspect-[3/4] w-40"
              />

              <div className="flex flex-col gap-2 font-mono text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Độ nét Laplacian:</span>
                  <span
                    className={cn(
                      'font-semibold tabular-nums',
                      laplacianScore === null
                        ? 'text-muted-foreground'
                        : isLaplacianOk
                          ? 'text-success'
                          : 'text-warning',
                    )}
                  >
                    {laplacianScore !== null
                      ? `${laplacianScore.toFixed(1)} ${isLaplacianOk ? '≥ 80 ✓' : '< 80 !'}`
                      : 'Chưa chấm'}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Độ sáng Y/V:</span>
                  <span
                    className={cn(
                      'font-semibold tabular-nums',
                      brightnessYv === null
                        ? 'text-muted-foreground'
                        : isBrightnessOk
                          ? 'text-success'
                          : 'text-warning',
                    )}
                  >
                    {brightnessYv !== null
                      ? `${Math.round(brightnessYv)} ${isBrightnessOk ? '∈ [55, 220] ✓' : 'ngoài ngưỡng'}`
                      : 'Chưa chấm'}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Khung khớp Pose:</span>
                  <span
                    className={cn(
                      'whitespace-nowrap font-semibold',
                      !selectedSupportsTryon
                        ? 'text-muted-foreground'
                        : poseOk
                          ? 'text-success'
                          : 'text-warning',
                    )}
                  >
                    {!selectedSupportsTryon
                      ? 'Không áp dụng'
                      : poseOk
                        ? 'Hợp lệ ✓'
                        : 'Cần ảnh mẫu'}
                  </span>
                </div>
              </div>
            </div>

            {/* Dual Vector Status Card */}
            <div className="flex flex-col gap-2.5 rounded-lg border border-border bg-surface p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-[13px] font-semibold text-foreground">
                  Trạng thái Dual Embedding
                </h3>
                <Layers className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              </div>
              <div className="flex flex-col gap-1.5 font-mono text-xs">
                <span
                  className={
                    selectedEmbStatus === 'SYNCED' ? 'text-success' : 'text-warning'
                  }
                >
                  FashionCLIP 512d {selectedEmbStatus === 'SYNCED' ? '✓' : '· Chờ đồng bộ'}
                </span>
                <span
                  className={
                    selectedEmbStatus === 'SYNCED' ? 'text-success' : 'text-warning'
                  }
                >
                  Vietnamese_Embedding 1024d{' '}
                  {selectedEmbStatus === 'SYNCED' ? '✓' : '· Chờ đồng bộ'}
                </span>
              </div>
            </div>

            {/* Try-On Toggle Card */}
            <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface p-3.5">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-foreground">Chế độ Thử đồ AR / VTON</p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  Bật cho quần áo; tắt với giày, túi, đồng hồ &amp; trang sức
                </p>
              </div>
              <button
                type="button"
                disabled={togglingTryon}
                onClick={() => void handleToggleSupportsTryon(selectedProduct)}
                className={cn(
                  'shrink-0 cursor-pointer rounded-md border px-2.5 py-1.5 font-mono text-[11px] font-semibold transition-colors disabled:opacity-50',
                  selectedSupportsTryon
                    ? 'border-accent bg-accent/10 text-accent hover:bg-accent hover:text-accent-foreground'
                    : 'border-border bg-surface-subtle text-muted-foreground hover:border-primary hover:text-foreground',
                )}
              >
                {selectedSupportsTryon ? 'Đang BẬT' : 'Đang TẮT'}
              </button>
            </div>

            {/* Compact SKU Variants List */}
            <div className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-[13px] font-semibold text-foreground">
                  Biến thể SKU ({selectedProduct.variants.length})
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setFormError(null);
                    setVariantOpen(true);
                  }}
                  className="cursor-pointer rounded-[4px] border border-border bg-surface-subtle px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:border-primary"
                >
                  + Thêm SKU
                </button>
              </div>

              <div className="flex flex-col divide-y divide-border">
                {selectedProduct.variants.map((v) => {
                  const avail = Math.max(0, v.onHandQty - v.reservedQty);
                  return (
                    <div
                      key={v.id}
                      className="flex items-center justify-between gap-2 py-2 text-xs first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          {v.colorHex ? (
                            <span
                              className="inline-block h-2.5 w-2.5 shrink-0 rounded-full border border-border"
                              style={{ backgroundColor: v.colorHex }}
                              aria-hidden="true"
                            />
                          ) : null}
                          <span className="truncate font-mono font-medium text-foreground">
                            {v.sku}
                          </span>
                        </div>
                        <span className="text-[11px] text-muted-foreground">
                          {v.colorName} · Size {v.size}
                        </span>
                      </div>
                      <div className="shrink-0 text-right font-mono tabular-nums">
                        <p className="font-medium text-foreground">{formatVnd(v.priceVnd)}</p>
                        <p
                          className={cn(
                            'text-[11px]',
                            avail <= 3 ? 'font-semibold text-danger' : 'text-muted-foreground',
                          )}
                        >
                          Còn {avail} sp
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Bottom Inspector Action (Matches Stitch SCR-13) */}
            <button
              type="button"
              onClick={() => void loadData(true)}
              disabled={refreshing}
              className="min-h-10 w-full cursor-pointer rounded-md border border-primary bg-surface px-4 py-2 text-[13px] font-medium text-primary transition-colors hover:bg-primary hover:text-primary-foreground disabled:opacity-50"
            >
              {refreshing ? 'Đang kiểm tra lại...' : 'Làm mới trạng thái kiểm định'}
            </button>
          </>
        ) : (
          <div className="py-10 text-center text-sm text-muted-foreground">
            Chọn một sản phẩm trong bảng để xem thông số OpenCV, MediaPipe và biến thể SKU.
          </div>
        )}
      </aside>

      {/* Create Product Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Thêm sản phẩm mới"
        description="Tạo sản phẩm thuộc 05 ngành hàng kèm biến thể SKU đầu tiên và cấu hình thử đồ AI."
      >
        <form onSubmit={(e) => void handleCreateProduct(e)} className="space-y-4">
          {formError ? (
            <div className="rounded-md border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">
              {formError}
            </div>
          ) : null}

          <div>
            <label className="mb-1.5 block text-xs font-medium text-foreground">
              Tên sản phẩm
            </label>
            <Input
              required
              value={prodName}
              onChange={(e) => {
                setProdName(e.target.value);
                if (!prodSlug) {
                  setProdSlug(
                    e.target.value
                      .toLowerCase()
                      .normalize('NFD')
                      .replace(/[\u0300-\u036f]/g, '')
                      .replace(/[^a-z0-9]+/g, '-')
                      .replace(/^-|-$/g, ''),
                  );
                }
              }}
              placeholder="Ví dụ: Áo polo dệt kim Navy"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-foreground">
                Đường dẫn (Slug)
              </label>
              <Input
                required
                value={prodSlug}
                onChange={(e) => setProdSlug(e.target.value)}
                placeholder="ao-polo-det-kim-navy"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-foreground">Danh mục</label>
              <select
                value={prodCategoryId || categories[0]?.id || ''}
                onChange={(e) => setProdCategoryId(e.target.value)}
                className="min-h-11 w-full rounded-md border border-border bg-surface px-3 text-sm text-foreground focus:border-primary focus:outline-none"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-foreground">
                Nhóm trang phục
              </label>
              <select
                value={prodGarmentCat}
                onChange={(e) => {
                  const val = e.target.value as 'TOP' | 'BOTTOM' | 'ONE_PIECE' | 'OTHER';
                  setProdGarmentCat(val);
                  setProdSupportsTryon(val !== 'OTHER');
                }}
                className="min-h-11 w-full rounded-md border border-border bg-surface px-3 text-sm text-foreground focus:border-primary focus:outline-none"
              >
                <option value="TOP">Áo (TOP)</option>
                <option value="BOTTOM">Quần &amp; Váy (BOTTOM)</option>
                <option value="ONE_PIECE">Đầm / Set (ONE_PIECE)</option>
                <option value="OTHER">Giày / Túi / Đồng hồ / Trang sức (OTHER)</option>
              </select>
            </div>
            <div className="flex items-end pb-2.5">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-foreground">
                <input
                  type="checkbox"
                  checked={prodSupportsTryon}
                  onChange={(e) => setProdSupportsTryon(e.target.checked)}
                  className="h-4 w-4 accent-primary"
                />
                <span>Hỗ trợ Thử đồ AR &amp; AI (chỉ quần áo)</span>
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-foreground">Mã SKU</label>
              <Input
                required
                value={prodSku}
                onChange={(e) => setProdSku(e.target.value)}
                placeholder="UB-PL-NAVY-M"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-foreground">
                Màu sắc &amp; Mã màu
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={prodColorHex}
                  onChange={(e) => setProdColorHex(e.target.value)}
                  aria-label="Chọn mã màu"
                  className="h-11 w-11 shrink-0 cursor-pointer rounded-md border border-border bg-surface p-1"
                />
                <Input
                  required
                  value={prodColor}
                  onChange={(e) => setProdColor(e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-foreground">Kích cỡ</label>
              <Input required value={prodSize} onChange={(e) => setProdSize(e.target.value)} />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-foreground">Giá (VNĐ)</label>
              <Input
                required
                type="number"
                min={1000}
                value={prodPrice}
                onChange={(e) => setProdPrice(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-foreground">Tồn đầu</label>
              <Input
                required
                type="number"
                min={0}
                value={prodQty}
                onChange={(e) => setProdQty(e.target.value)}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Hủy
            </Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'Đang lưu...' : 'Tạo sản phẩm'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Create Category Modal */}
      <Modal
        open={categoryOpen}
        onClose={() => setCategoryOpen(false)}
        title="Thêm danh mục mới"
        description="Hỗ trợ tối đa 02 cấp danh mục trong phạm vi cửa hàng."
      >
        <form onSubmit={(e) => void handleCreateCategory(e)} className="space-y-4">
          {formError ? (
            <div className="rounded-md border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">
              {formError}
            </div>
          ) : null}
          <div>
            <label className="mb-1.5 block text-xs font-medium text-foreground">
              Tên danh mục
            </label>
            <Input
              required
              value={catName}
              onChange={(e) => {
                setCatName(e.target.value);
                if (!catSlug) {
                  setCatSlug(
                    e.target.value
                      .toLowerCase()
                      .normalize('NFD')
                      .replace(/[\u0300-\u036f]/g, '')
                      .replace(/[^a-z0-9]+/g, '-')
                      .replace(/^-|-$/g, ''),
                  );
                }
              }}
              placeholder="Ví dụ: Giày dép"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-foreground">
              Đường dẫn (Slug)
            </label>
            <Input
              required
              value={catSlug}
              onChange={(e) => setCatSlug(e.target.value)}
              placeholder="giay-dep"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setCategoryOpen(false)}>
              Hủy
            </Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'Đang lưu...' : 'Lưu danh mục'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Add Variant Modal */}
      <Modal
        open={variantOpen}
        onClose={() => setVariantOpen(false)}
        title={`Thêm biến thể SKU`}
        description={selectedProduct?.name}
      >
        <form onSubmit={(e) => void handleAddVariant(e)} className="space-y-4">
          {formError ? (
            <div className="rounded-md border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">
              {formError}
            </div>
          ) : null}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-foreground">Mã SKU</label>
              <Input
                required
                value={varSku}
                onChange={(e) => setVarSku(e.target.value)}
                placeholder="UB-SM-TRANG-XL"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-foreground">
                Màu sắc &amp; Mã màu
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={varColorHex}
                  onChange={(e) => setVarColorHex(e.target.value)}
                  aria-label="Chọn mã màu"
                  className="h-11 w-11 shrink-0 cursor-pointer rounded-md border border-border bg-surface p-1"
                />
                <Input required value={varColor} onChange={(e) => setVarColor(e.target.value)} />
              </div>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-foreground">Kích cỡ</label>
              <Input required value={varSize} onChange={(e) => setVarSize(e.target.value)} />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-foreground">Giá (VNĐ)</label>
              <Input
                required
                type="number"
                min={1000}
                value={varPrice}
                onChange={(e) => setVarPrice(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-foreground">Tồn kho</label>
              <Input
                required
                type="number"
                min={0}
                value={varQty}
                onChange={(e) => setVarQty(e.target.value)}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setVariantOpen(false)}>
              Hủy
            </Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'Đang lưu...' : 'Lưu SKU'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
