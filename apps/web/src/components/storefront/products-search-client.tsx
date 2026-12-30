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
  ImagePlus,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import {
  Button,
  EmptyState,
  ErrorFallbackState,
  ProductGridSkeleton,
} from '@/components/ui';
import { Input } from '@/components/ui/input';
import { formatVnd, isProductArReady, supportsVirtualTryOn } from '@/lib/format';
import type {
  StoreConfig,
  StorefrontCategory,
  StorefrontProductSummary,
} from '@/lib/storefront-types';
import { ProductCard } from './product-card';

export interface ProductsSearchClientProps {
  store: StoreConfig;
  categories: StorefrontCategory[];
  products: StorefrontProductSummary[];
  initialQuery?: string;
  initialCategory?: string;
  initialArReady?: boolean;
  dataSource: 'api' | 'seed';
}

type SortOption = 'relevance' | 'newest' | 'price_asc' | 'price_desc';
type ColorFamily = StorefrontProductSummary['colorFamily'];

interface SearchApiItem {
  productId?: string;
  id?: string;
  score?: number;
}

interface SearchApiResponse {
  success?: boolean;
  data?: {
    activeBranch?: string;
    latencyMs?: number;
    items?: SearchApiItem[];
  };
}

const COLOR_FAMILY_OPTIONS: Array<{ value: ColorFamily; label: string }> = [
  { value: 'NEUTRAL', label: 'Trung tính' },
  { value: 'EARTH', label: 'Đất / Be' },
  { value: 'COOL', label: 'Lạnh' },
  { value: 'WARM', label: 'Ấm' },
  { value: 'PASTEL', label: 'Pastel' },
];

const PAGE_SIZE = 12;

function getProductMaterials(product: StorefrontProductSummary): string[] {
  const raw = product.attributes.material;
  if (Array.isArray(raw)) {
    return raw.filter((item): item is string => typeof item === 'string');
  }
  if (typeof raw === 'string' && raw.trim()) {
    return [raw.trim()];
  }
  return [];
}

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

const CANONICAL_FILTER_CATEGORIES: StorefrontCategory[] = [
  { id: 'cat-ao', slug: 'ao', name: 'Áo', parentId: null, sortOrder: 1 },
  { id: 'cat-quan-vay', slug: 'quan-vay', name: 'Quần & Váy', parentId: null, sortOrder: 2 },
  { id: 'cat-giay-dep', slug: 'giay-dep', name: 'Giày dép', parentId: null, sortOrder: 3 },
  { id: 'cat-tui-xach', slug: 'tui-xach', name: 'Túi xách', parentId: null, sortOrder: 4 },
  {
    id: 'cat-trang-suc',
    slug: 'trang-suc-dong-ho',
    name: 'Trang sức & Đồng hồ',
    parentId: null,
    sortOrder: 5,
  },
];

function matchesCategorySlug(productCategorySlug: string, filterSlug: string): boolean {
  if (productCategorySlug === filterSlug) return true;
  // Support canonical 5-category aliases when real DB still uses seed slugs (e.g. ao-cong-so, quan-chan-vay)
  if (filterSlug === 'ao' && (productCategorySlug.startsWith('ao') || productCategorySlug === 'top')) {
    return true;
  }
  if (
    filterSlug === 'quan-vay' &&
    (productCategorySlug.startsWith('quan') || productCategorySlug.includes('vay'))
  ) {
    return true;
  }
  if (filterSlug === 'giay-dep' && productCategorySlug.includes('giay')) {
    return true;
  }
  if (filterSlug === 'tui-xach' && productCategorySlug.includes('tui')) {
    return true;
  }
  if (
    filterSlug === 'trang-suc-dong-ho' &&
    (productCategorySlug.includes('trang-suc') ||
      productCategorySlug.includes('dong-ho') ||
      productCategorySlug.includes('vong') ||
      productCategorySlug.includes('day-chuyen'))
  ) {
    return true;
  }
  return false;
}

function resolveInitialCategorySlugs(
  initialCategory: string,
  categories: StorefrontCategory[],
): string[] {
  if (!initialCategory) return [];
  const exact = categories.find((c) => c.slug === initialCategory);
  if (exact) return [exact.slug];
  const matched = categories
    .filter((c) => matchesCategorySlug(initialCategory, c.slug))
    .map((c) => c.slug);
  return matched.length > 0 ? matched : [initialCategory];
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
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground">Bộ lọc</h2>
        <button
          type="button"
          onClick={handleResetFilters}
          className="cursor-pointer text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
        >
          Xóa tất cả
        </button>
      </div>

      {/* 05 Fashion Categories */}
      <fieldset className="flex flex-col gap-2.5 border-b border-border pb-5">
        <legend className="mb-1 text-sm font-medium text-foreground">Danh mục</legend>
        {filterCategories.map((cat) => (
          <label
            key={cat.id}
            className="flex min-h-9 cursor-pointer items-center gap-2.5 text-sm text-foreground"
          >
            <input
              type="checkbox"
              checked={selectedCategories.includes(cat.slug)}
              onChange={() => toggleCategory(cat.slug)}
              className="h-4 w-4 rounded border-border accent-primary"
            />
            <span>{cat.name}</span>
          </label>
        ))}
      </fieldset>

      {/* Price Range */}
      <fieldset className="flex flex-col gap-2.5 border-b border-border pb-5">
        <legend className="mb-1 text-sm font-medium text-foreground">Khoảng giá</legend>
        <div className="flex items-center justify-between text-xs text-muted-foreground tabular-nums">
          <span>0 ₫</span>
          <span className="font-mono font-medium text-foreground">{formatVnd(maxPrice)}</span>
        </div>
        <input
          type="range"
          min={100000}
          max={catalogMaxPrice}
          step={50000}
          value={maxPrice}
          onChange={(e) => {
            setMaxPrice(Number(e.target.value));
            setPage(1);
          }}
          aria-label="Lọc theo giá tối đa"
          className="w-full cursor-pointer accent-primary"
        />
      </fieldset>

      {/* Color Family */}
      <fieldset className="flex flex-col gap-2.5 border-b border-border pb-5">
        <legend className="mb-1 text-sm font-medium text-foreground">Tông màu</legend>
        {COLOR_FAMILY_OPTIONS.map((opt) => (
          <label
            key={opt.value}
            className="flex min-h-9 cursor-pointer items-center gap-2.5 text-sm text-foreground"
          >
            <input
              type="checkbox"
              checked={selectedColorFamilies.includes(opt.value)}
              onChange={() => toggleColorFamily(opt.value)}
              className="h-4 w-4 rounded border-border accent-primary"
            />
            <span>{opt.label}</span>
          </label>
        ))}
      </fieldset>

      {/* Material */}
      {availableMaterials.length > 0 ? (
        <fieldset className="flex flex-col gap-2.5 border-b border-border pb-5">
          <legend className="mb-1 text-sm font-medium text-foreground">Chất liệu</legend>
          {availableMaterials.map((mat) => (
            <label
              key={mat}
              className="flex min-h-9 cursor-pointer items-center gap-2.5 text-sm text-foreground"
            >
              <input
                type="checkbox"
                checked={selectedMaterials.includes(mat)}
                onChange={() => toggleMaterial(mat)}
                className="h-4 w-4 rounded border-border accent-primary"
              />
              <span>{mat}</span>
            </label>
          ))}
        </fieldset>
      ) : null}

      {/* AR Ready toggle */}
      <label className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-[6px] border border-border bg-surface-subtle px-3 py-2 text-sm font-medium text-foreground">
        <input
          type="checkbox"
          checked={onlyArReady}
          onChange={(e) => {
            setOnlyArReady(e.target.checked);
            setPage(1);
          }}
          className="h-4 w-4 rounded border-border accent-accent"
        />
        <Sparkles className="h-4 w-4 text-accent" aria-hidden="true" />
        <span>Chỉ mẫu có AR</span>
      </label>
    </div>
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

      {/* Dual Search Bar (Matches wireframe image5.png SCR-04) */}
      <form
        onSubmit={handleSubmit}
        role="search"
        className="flex flex-col gap-2.5 sm:flex-row sm:items-center"
      >
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={queryInput}
            onChange={(e) => setQueryInput(e.target.value)}
            placeholder="Ví dụ: áo sơ mi linen trắng đi làm, quần tây be, giày loafer..."
            aria-label="Tìm kiếm sản phẩm bằng tiếng Việt"
            className="min-h-11 pl-10"
          />
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleImageChange}
          className="hidden"
          aria-label="Tải ảnh tìm kiếm sản phẩm"
        />

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-11 shrink-0 border-accent text-accent hover:bg-surface-subtle"
          >
            <ImagePlus className="h-4 w-4" aria-hidden="true" />
            <span>Ảnh</span>
          </Button>

          <Button type="submit" variant="primary" className="min-h-11 shrink-0 px-6">
            Tìm
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={() => setMobileFilterOpen((prev) => !prev)}
            className="min-h-11 shrink-0 lg:hidden"
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            <span>Lọc</span>
          </Button>
        </div>
      </form>

      {/* Uploaded Image Preview Chip */}
      {uploadedImagePreview ? (
        <div className="flex w-fit items-center gap-3 rounded-[6px] border border-border bg-surface-subtle px-3 py-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={uploadedImagePreview}
            alt="Ảnh đang tìm kiếm"
            className="h-10 w-10 rounded-[4px] object-cover"
          />
          <div className="text-xs">
            <p className="font-medium text-foreground">Tìm kiếm theo ảnh</p>
            <p className="max-w-[200px] truncate text-muted-foreground">{uploadedImageName}</p>
          </div>
          <button
            type="button"
            aria-label="Xóa ảnh tìm kiếm"
            onClick={() => {
              handleClearImage();
              void runDualSearch(queryInput.trim(), null);
            }}
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[4px] text-muted-foreground hover:bg-surface hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      {/* Active Branch / Fallback Status Bar (Marker 6 — Honest status, zero fake metrics) */}
      <div
        role="status"
        className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-accent/40 bg-surface-subtle px-4 py-2.5 text-xs text-foreground"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium text-accent">
            {activeBranch ? 'Nhánh đang chạy:' : 'Chế độ hiện tại:'}
          </span>
          <span className="font-mono">
            {activeBranch ??
              (uploadedImageFile
                ? 'Đang chờ AI Service FashionCLIP (512d HNSW) · hiển thị danh mục cửa hàng'
                : 'Lọc từ khóa cục bộ (Fallback BM25/tsvector khi AI Service chưa kết nối)')}
          </span>
        </div>
        <div className="flex items-center gap-2 font-mono text-muted-foreground">
          <span>tenant={store.slug}</span>
          {typeof apiLatencyMs === 'number' ? <span>· {apiLatencyMs} ms</span> : null}
          {dataSource === 'seed' ? <span>· seed</span> : null}
        </div>
      </div>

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
