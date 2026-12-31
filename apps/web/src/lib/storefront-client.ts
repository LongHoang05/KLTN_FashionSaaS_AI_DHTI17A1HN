import {
  DEFAULT_STOREFRONT_CATEGORIES,
  SEED_PRODUCTS,
  SEED_STORES,
} from './storefront-seed';
import type {
  StoreConfig,
  StorefrontCategory,
  StorefrontProductDetail,
  StorefrontProductSummary,
} from './storefront-types';

export { DEFAULT_STOREFRONT_CATEGORIES };

function getApiBaseUrl(): string {
  return (
    process.env.API_INTERNAL_BASE_URL?.replace(/\/$/, '') ??
    process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, '') ??
    'http://127.0.0.1:4000/api/v1'
  );
}

async function fetchJsonWithTimeout<T>(url: string, tenantSlug: string): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(url, {
      headers: { 'X-Tenant-Slug': tenantSlug },
      signal: controller.signal,
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { success?: boolean; data?: T };
    return body.success && body.data !== undefined ? body.data : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchStoreConfig(
  slug: string,
): Promise<{ config: StoreConfig | null; source: 'api' | 'seed' }> {
  const normalized = slug.trim().toLowerCase();
  const apiData = await fetchJsonWithTimeout<
    Omit<StoreConfig, 'exchangeWindowDays' | 'shippingPolicyNote'> & {
      exchangeWindowDays?: number;
      shippingPolicyNote?: string;
    }
  >(`${getApiBaseUrl()}/store/config?slug=${encodeURIComponent(normalized)}`, normalized);

  if (apiData) {
    return {
      source: 'api',
      config: {
        tenantId: apiData.tenantId,
        slug: apiData.slug,
        name: apiData.name,
        themeConfig: apiData.themeConfig ?? {},
        contactPhone: apiData.contactPhone ?? null,
        contactEmail: apiData.contactEmail ?? null,
        exchangeWindowDays: apiData.exchangeWindowDays ?? 7,
        shippingPolicyNote:
          apiData.shippingPolicyNote ??
          'Miễn phí vận chuyển đơn từ 500.000 ₫ · Đổi size trong 7 ngày',
      },
    };
  }

  return {
    source: 'seed',
    config: SEED_STORES[normalized] ?? null,
  };
}

export async function fetchStorefrontCatalog(slug: string): Promise<{
  categories: StorefrontCategory[];
  products: StorefrontProductSummary[];
  source: 'api' | 'seed';
}> {
  const normalized = slug.trim().toLowerCase();
  const [apiCategories, apiProducts] = await Promise.all([
    fetchJsonWithTimeout<StorefrontCategory[]>(
      `${getApiBaseUrl()}/storefront/categories?slug=${encodeURIComponent(normalized)}`,
      normalized,
    ),
    fetchJsonWithTimeout<StorefrontProductSummary[]>(
      `${getApiBaseUrl()}/storefront/products?slug=${encodeURIComponent(normalized)}&limit=24`,
      normalized,
    ),
  ]);

  if (apiProducts) {
    return {
      source: 'api',
      categories:
        apiCategories && apiCategories.length > 0 ? apiCategories : DEFAULT_STOREFRONT_CATEGORIES,
      products: apiProducts,
    };
  }

  return {
    source: 'seed',
    categories: DEFAULT_STOREFRONT_CATEGORIES,
    products: SEED_PRODUCTS[normalized] ?? [],
  };
}

export async function fetchStorefrontProductDetail(
  tenantSlug: string,
  productSlug: string,
): Promise<{ product: StorefrontProductDetail | null; source: 'api' | 'seed' }> {
  const normalizedTenant = tenantSlug.trim().toLowerCase();
  const normalizedProduct = productSlug.trim().toLowerCase();

  const apiData = await fetchJsonWithTimeout<StorefrontProductDetail>(
    `${getApiBaseUrl()}/storefront/products/${encodeURIComponent(normalizedProduct)}?tenantSlug=${encodeURIComponent(normalizedTenant)}`,
    normalizedTenant,
  );

  if (apiData) {
    return { source: 'api', product: apiData };
  }

  const tenantSeed = SEED_PRODUCTS[normalizedTenant] ?? [];
  const found = tenantSeed.find((item) => item.slug === normalizedProduct) ?? null;
  return { source: 'seed', product: found };
}
