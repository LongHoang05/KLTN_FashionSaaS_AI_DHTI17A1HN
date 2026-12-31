import type { StorefrontCategory, StorefrontProductSummary } from '@/lib/storefront-types';

export type SortOption = 'relevance' | 'newest' | 'price_asc' | 'price_desc';
export type ColorFamily = StorefrontProductSummary['colorFamily'];

export interface SearchApiItem {
  productId?: string;
  id?: string;
  score?: number;
}

export interface SearchApiResponse {
  success?: boolean;
  data?: {
    activeBranch?: string;
    latencyMs?: number;
    items?: SearchApiItem[];
  };
}

export const COLOR_FAMILY_OPTIONS: Array<{ value: ColorFamily; label: string }> = [
  { value: 'NEUTRAL', label: 'Trung tính' },
  { value: 'EARTH', label: 'Đất / Be' },
  { value: 'COOL', label: 'Lạnh' },
  { value: 'WARM', label: 'Ấm' },
  { value: 'PASTEL', label: 'Pastel' },
];

export const PAGE_SIZE = 12;

export const CANONICAL_FILTER_CATEGORIES: StorefrontCategory[] = [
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

export function getProductMaterials(product: StorefrontProductSummary): string[] {
  const raw = product.attributes.material;
  if (Array.isArray(raw)) {
    return raw.filter((item): item is string => typeof item === 'string');
  }
  if (typeof raw === 'string' && raw.trim()) {
    return [raw.trim()];
  }
  return [];
}

export function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function matchesCategorySlug(productCategorySlug: string, filterSlug: string): boolean {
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

export function resolveInitialCategorySlugs(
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
