'use client';

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import { useRouter } from 'next/navigation';
import {
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import {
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
import { ProductsFilterSidebar } from './products-filter-sidebar';
import { ProductsSearchBar } from './products-search-bar';
import {
  CANONICAL_FILTER_CATEGORIES,
  PAGE_SIZE,
  type ColorFamily,
  type SearchApiResponse,
  type SortOption,
  getProductMaterials,
  matchesCategorySlug,
  normalizeText,
  resolveInitialCategorySlugs,
} from './products-search-helpers';

export interface ProductsSearchClientProps {
  store: StoreConfig;
  categories: StorefrontCategory[];
  products: StorefrontProductSummary[];
  initialQuery?: string;
  initialCategory?: string;
  initialArReady?: boolean;
  dataSource: 'api' | 'seed';
}

export function ProductsSearchClient({
  store,
  categories,
  products,
  initialQuery = '',
  initialCategory = '',
  initialArReady = false,
  dataSource,
}: ProductsSearchClientProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [queryInput, setQueryInput] = useState(initialQuery);
  const [appliedQuery, setAppliedQuery] = useState(initialQuery);
  const filterCategories = useMemo(() => {
    const extra = categories.filter(
      (cat) => !CANONICAL_FILTER_CATEGORIES.some((base) => matchesCategorySlug(cat.slug, base.slug)),
    );
    return [...CANONICAL_FILTER_CATEGORIES, ...extra];
  }, [categories]);

  const [selectedCategories, setSelectedCategories] = useState<string[]>(() =>
    resolveInitialCategorySlugs(initialCategory, filterCategories),
  );
  const [selectedColorFamilies, setSelectedColorFamilies] = useState<ColorFamily[]>([]);
  const [selectedMaterials, setSelectedMaterials] = useState<string[]>([]);
  const [maxPrice, setMaxPrice] = useState<number>(2000000);
  const [onlyArReady, setOnlyArReady] = useState(initialArReady);
  const [sortBy, setSortBy] = useState<SortOption>('relevance');
  const [page, setPage] = useState(1);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  // Image search state (FashionCLIP 512d branch)
  const [uploadedImageName, setUploadedImageName] = useState<string | null>(null);
  const [uploadedImagePreview, setUploadedImagePreview] = useState<string | null>(null);
  const [uploadedImageFile, setUploadedImageFile] = useState<File | null>(null);

  // Real search API state (never fabricates cosine scores or latency)
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [activeBranch, setActiveBranch] = useState<string | null>(null);
  const [apiLatencyMs, setApiLatencyMs] = useState<number | null>(null);
  const [scoreByProductId, setScoreByProductId] = useState<Map<string, number>>(new Map());
  const [isFallbackMode, setIsFallbackMode] = useState(true);

  const availableMaterials = useMemo(() => {
    const set = new Set<string>();
    for (const product of products) {
      for (const mat of getProductMaterials(product)) {
        set.add(mat);
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'vi'));
  }, [products]);

  const catalogMaxPrice = useMemo(() => {
    const max = products.reduce((acc, item) => Math.max(acc, item.maxPriceVnd), 1000000);
    return Math.ceil(max / 100000) * 100000;
  }, [products]);

  useEffect(() => {
    setMaxPrice(catalogMaxPrice);
  }, [catalogMaxPrice]);

  // Sync URL search params (e.g. clicking category links in the sticky header)
  // into local filter state when Next.js reuses the mounted client component.
  useEffect(() => {
    setSelectedCategories(resolveInitialCategorySlugs(initialCategory, filterCategories));
    setPage(1);
  }, [initialCategory, filterCategories]);

  useEffect(() => {
    setQueryInput(initialQuery);
    setAppliedQuery(initialQuery);
    setPage(1);
  }, [initialQuery]);

  useEffect(() => {
    setOnlyArReady(initialArReady);
    setPage(1);
  }, [initialArReady]);

  useEffect(() => {
    return () => {
      if (uploadedImagePreview) {
        URL.revokeObjectURL(uploadedImagePreview);
      }
    };
  }, [uploadedImagePreview]);

  function toggleCategory(slug: string) {
    setSelectedCategories((prev) =>
      prev.includes(slug) ? prev.filter((item) => item !== slug) : [...prev, slug],
    );
    setPage(1);
  }

  function toggleColorFamily(value: ColorFamily) {
    setSelectedColorFamilies((prev) =>
      prev.includes(value) ? prev.filter((item) => item !== value) : [...prev, value],
    );
    setPage(1);
  }

  function toggleMaterial(value: string) {
    setSelectedMaterials((prev) =>
      prev.includes(value) ? prev.filter((item) => item !== value) : [...prev, value],
    );
    setPage(1);
  }

  function handleResetFilters() {
    setSelectedCategories([]);
    setSelectedColorFamilies([]);
    setSelectedMaterials([]);
    setMaxPrice(catalogMaxPrice);
    setOnlyArReady(false);
    setQueryInput('');
    setAppliedQuery('');
    handleClearImage();
    setActiveBranch(null);
    setApiLatencyMs(null);
    setScoreByProductId(new Map());
    setIsFallbackMode(true);
    setSearchError(null);
    setPage(1);
    router.replace(`/s/${store.slug}/products`);
  }

  function handleClearImage() {
    if (uploadedImagePreview) {
      URL.revokeObjectURL(uploadedImagePreview);
    }
    setUploadedImageFile(null);
    setUploadedImagePreview(null);
    setUploadedImageName(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }

  function handleImageChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (uploadedImagePreview) {
      URL.revokeObjectURL(uploadedImagePreview);
    }
    setUploadedImageFile(file);
    setUploadedImageName(file.name);
    setUploadedImagePreview(URL.createObjectURL(file));
    setSearchError(null);
    void runDualSearch(queryInput.trim(), file);
  }

  async function runDualSearch(textQuery: string, imageFile: File | null) {
    setAppliedQuery(textQuery);
    setPage(1);
    setSearchError(null);

    if (!textQuery && !imageFile) {
      setActiveBranch(null);
      setApiLatencyMs(null);
      setScoreByProductId(new Map());
      setIsFallbackMode(true);
      return;
    }

    setIsSearching(true);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);

    try {
      const res = imageFile
        ? await (() => {
            const form = new FormData();
            form.append('image', imageFile);
            if (textQuery) form.append('query', textQuery);
            return fetch('/api/v1/storefront/search', {
              method: 'POST',
              headers: { 'X-Tenant-Slug': store.slug },
              body: form,
              signal: controller.signal,
            });
          })()
        : await fetch('/api/v1/storefront/search', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Tenant-Slug': store.slug,
            },
            body: JSON.stringify({ query: textQuery }),
            signal: controller.signal,
          });

      if (!res.ok) {
        // Honest fallback to keyword filtering when /storefront/search is not wired yet (NFR-REL-04)
        setActiveBranch(null);
        setApiLatencyMs(null);
        setScoreByProductId(new Map());
        setIsFallbackMode(true);
        return;
      }

      const json = (await res.json()) as SearchApiResponse;
      if (json.success && json.data?.items) {
        const nextScores = new Map<string, number>();
        for (const item of json.data.items) {
          const id = item.productId ?? item.id;
          if (id && typeof item.score === 'number') {
            nextScores.set(id, item.score);
          }
        }
        setScoreByProductId(nextScores);
        setActiveBranch(
          json.data.activeBranch ??
            (imageFile ? 'Marqo/marqo-fashionCLIP (512d)' : 'AITeamVN/Vietnamese_Embedding (1024d)'),
        );
        setApiLatencyMs(typeof json.data.latencyMs === 'number' ? json.data.latencyMs : null);
        setIsFallbackMode(false);
      } else {
        setIsFallbackMode(true);
        setScoreByProductId(new Map());
      }
    } catch {
      // Fallback cleanly to local keyword/filter matching without inventing scores
      setActiveBranch(null);
      setApiLatencyMs(null);
      setScoreByProductId(new Map());
      setIsFallbackMode(true);
    } finally {
      clearTimeout(timer);
      setIsSearching(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = queryInput.trim();
    const params = new URLSearchParams();
    if (trimmed) params.set('q', trimmed);
    if (selectedCategories.length === 1) params.set('category', selectedCategories[0]!);
    if (onlyArReady) params.set('arReady', 'true');
    const qs = params.toString();
    router.replace(qs ? `/s/${store.slug}/products?${qs}` : `/s/${store.slug}/products`);
    void runDualSearch(trimmed, uploadedImageFile);
  }

  const filteredProducts = useMemo(() => {
    const normalizedQuery = normalizeText(appliedQuery);
    const hasVectorResults = !isFallbackMode && scoreByProductId.size > 0;

    const list = products.filter((item) => {
      if (
        selectedCategories.length > 0 &&
        !selectedCategories.some((slug) => matchesCategorySlug(item.category.slug, slug))
      ) {
        return false;
      }
      if (selectedColorFamilies.length > 0 && !selectedColorFamilies.includes(item.colorFamily)) {
        return false;
      }
      if (selectedMaterials.length > 0) {
        const mats = getProductMaterials(item);
        const matched = selectedMaterials.some((selected) => mats.includes(selected));
        if (!matched) return false;
      }
      if (item.minPriceVnd > maxPrice) {
        return false;
      }
      if (onlyArReady) {
        const canTryOn = supportsVirtualTryOn(item);
        if (!canTryOn || !isProductArReady(item.arReady, item.garmentCategory, canTryOn)) {
          return false;
        }
      }
      if (hasVectorResults) {
        return scoreByProductId.has(item.id);
      }
      if (normalizedQuery && !uploadedImageFile) {
        const haystack = normalizeText(
          `${item.name} ${item.category.name} ${item.colors.map((c) => c.name).join(' ')} ${getProductMaterials(item).join(' ')}`,
        );
        return haystack.includes(normalizedQuery);
      }
      return true;
    });

    const sorted = [...list];
    if (sortBy === 'price_asc') {
      sorted.sort((a, b) => a.minPriceVnd - b.minPriceVnd);
    } else if (sortBy === 'price_desc') {
      sorted.sort((a, b) => b.minPriceVnd - a.minPriceVnd);
    } else if (sortBy === 'relevance' && hasVectorResults) {
      sorted.sort((a, b) => (scoreByProductId.get(b.id) ?? 0) - (scoreByProductId.get(a.id) ?? 0));
    }
    return sorted;
  }, [
    products,
    appliedQuery,
    uploadedImageFile,
    isFallbackMode,
    scoreByProductId,
    selectedCategories,
    selectedColorFamilies,
    selectedMaterials,
    maxPrice,
    onlyArReady,
    sortBy,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginatedProducts = filteredProducts.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );

  const filterPanelContent = (
    <ProductsFilterSidebar
      categories={filterCategories}
      selectedCategories={selectedCategories}
      maxPrice={maxPrice}
      catalogMaxPrice={catalogMaxPrice}
      selectedColorFamilies={selectedColorFamilies}
      availableMaterials={availableMaterials}
      selectedMaterials={selectedMaterials}
      onlyArReady={onlyArReady}
      onReset={handleResetFilters}
      onToggleCategory={toggleCategory}
      onMaxPriceChange={(value) => {
        setMaxPrice(value);
        setPage(1);
      }}
      onToggleColorFamily={toggleColorFamily}
      onToggleMaterial={toggleMaterial}
      onOnlyArReadyChange={(checked) => {
        setOnlyArReady(checked);
        setPage(1);
      }}
    />
  );

  return (
    <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
      {/* Page Title */}
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-2xl font-semibold tracking-[-0.015em] text-foreground sm:text-[28px]">
          Tìm kiếm kép &amp; Danh mục
        </h1>
        <p className="text-sm text-muted-foreground">
          Tìm bằng mô tả tiếng Việt (<span className="font-mono text-xs">Vietnamese_Embedding 1024d</span>) hoặc ảnh mẫu (<span className="font-mono text-xs">FashionCLIP 512d</span>).
        </p>
      </div>

      <ProductsSearchBar
        tenantSlug={store.slug}
        queryInput={queryInput}
        fileInputRef={fileInputRef}
        uploadedImagePreview={uploadedImagePreview}
        uploadedImageName={uploadedImageName}
        hasUploadedImage={Boolean(uploadedImageFile)}
        activeBranch={activeBranch}
        apiLatencyMs={apiLatencyMs}
        dataSource={dataSource}
        onQueryChange={setQueryInput}
        onSubmit={handleSubmit}
        onImageChange={handleImageChange}
        onClearImage={() => {
          handleClearImage();
          void runDualSearch(queryInput.trim(), null);
        }}
        onToggleMobileFilter={() => setMobileFilterOpen((prev) => !prev)}
      />

      {/* Main Content: Sidebar Filters + Results Grid */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:col-span-3 lg:block">
          <div className="sticky top-24 rounded-[8px] border border-border bg-surface p-5">
            {filterPanelContent}
          </div>
        </aside>

        {/* Mobile/Tablet Collapsible Filters */}
        {mobileFilterOpen ? (
          <aside className="rounded-[8px] border border-border bg-surface p-5 lg:hidden">
            {filterPanelContent}
          </aside>
        ) : null}

        {/* Results */}
        <div className="flex flex-col gap-6 lg:col-span-9">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
            <p className="text-sm font-medium text-foreground">
              Kết quả phù hợp{' '}
              <span className="font-mono text-muted-foreground tabular-nums">
                ({filteredProducts.length} SP)
              </span>
            </p>

            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              <span>Sắp xếp:</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="min-h-10 cursor-pointer rounded-[6px] border border-border bg-surface px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <option value="relevance">Liên quan</option>
                <option value="newest">Mới nhất</option>
                <option value="price_asc">Giá tăng dần</option>
                <option value="price_desc">Giá giảm dần</option>
              </select>
            </label>
          </div>

          {searchError ? (
            <ErrorFallbackState
              code="SEARCH_FALLBACK"
              title="Không thể gọi tìm kiếm ngữ nghĩa"
              description={searchError}
              action={
                <Button variant="outline" size="sm" onClick={handleResetFilters}>
                  Xóa bộ lọc
                </Button>
              }
            />
          ) : null}

          {isSearching ? (
            <ProductGridSkeleton count={6} />
          ) : paginatedProducts.length === 0 ? (
            <EmptyState
              title="Không tìm thấy sản phẩm phù hợp"
              description="Thử bỏ bớt bộ lọc hoặc nhập từ khóa ngắn gọn hơn (ví dụ: sơ mi, quần tây, loafer, túi tote)."
              action={
                <Button variant="outline" onClick={handleResetFilters}>
                  Xem toàn bộ sản phẩm
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-2 items-stretch gap-4 sm:grid-cols-3 sm:gap-6 xl:grid-cols-4">
              {paginatedProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  tenantSlug={store.slug}
                  product={product}
                  similarityScore={!isFallbackMode ? scoreByProductId.get(product.id) : undefined}
                />
              ))}
            </div>
          )}

          {/* Pagination Footer */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-5 text-xs text-muted-foreground">
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={currentPage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                aria-label="Trang trước"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="font-mono tabular-nums">
                Trang {currentPage} / {totalPages}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={currentPage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                aria-label="Trang sau"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
            <span>Fallback BM25/tsvector khi AI Service bận (NFR-REL-04)</span>
          </div>
        </div>
      </div>
    </div>
  );
}
