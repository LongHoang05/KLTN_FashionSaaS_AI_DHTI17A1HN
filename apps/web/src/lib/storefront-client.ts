import type {
  StoreConfig,
  StorefrontCategory,
  StorefrontProductDetail,
  StorefrontProductSummary,
} from './storefront-types';

/**
 * Seed catalog mirroring infra/sql/002_seed_shop_a_b.sql — used ONLY as a graceful
 * fallback when the NestJS API / PostgreSQL 16 Docker stack is offline in local dev.
 */
const SEED_STORES: Record<string, StoreConfig> = {
  'urban-basic': {
    tenantId: 'aaaaaaaa-0000-0000-0000-000000000001',
    slug: 'urban-basic',
    name: 'Urban Basic',
    preset: 'urban-basic',
    themeConfig: {
      preset: 'urban-basic',
      color_primary: '#1B365D',
      color_accent: '#0F766E',
      color_surface: '#FFFFFF',
      font_family: 'Inter',
      home_sections: ['hero', 'new', 'paired', 'policy'],
      hero_title: 'Tối giản cho ngày làm việc.',
      hero_subtitle:
        'Chất liệu linen và len pha thoáng nhẹ, phom dáng chuẩn mực cho nhịp sống công sở hiện đại.',
      hero_cta_label: 'Khám phá BST mới',
    },
    contactPhone: '0900000001',
    contactEmail: 'admin@urban-basic.local',
    exchangeWindowDays: 7,
    shippingPolicyNote: 'Giao nhanh 2–3 ngày · Miễn phí đơn từ 500.000 ₫',
  },
  'street-vibe': {
    tenantId: 'bbbbbbbb-0000-0000-0000-000000000002',
    slug: 'street-vibe',
    name: 'Street Vibe',
    preset: 'street-vibe',
    themeConfig: {
      preset: 'street-vibe',
      color_primary: '#18181B',
      color_accent: '#B91C1C',
      color_surface: '#111827',
      font_family: 'Space Grotesk',
      home_sections: ['hero', 'drop', 'bestseller', 'policy'],
      hero_title: 'Phom rộng. Đậm chất phố.',
      hero_subtitle:
        'Cotton nỉ 420gsm định hình phom boxy kết hợp túi hộp đa năng — cùng kiến trúc đa gian hàng, thay đổi toàn bộ diện mạo qua Theme Engine.',
      hero_cta_label: 'Khám phá Drop mới',
    },
    contactPhone: '0900000003',
    contactEmail: 'admin@street-vibe.local',
    exchangeWindowDays: 3,
    shippingPolicyNote: 'Đồng giá ship 25.000 ₫ · Đổi size nguyên tag trong 3 ngày',
  },
};

const SEED_CATEGORIES: Record<string, StorefrontCategory[]> = {
  'urban-basic': [
    {
      id: '40000000-0000-0000-0000-000000000001',
      slug: 'ao-cong-so',
      name: 'Áo công sở',
      parentId: null,
      sortOrder: 1,
    },
    {
      id: '40000000-0000-0000-0000-000000000002',
      slug: 'quan-chan-vay',
      name: 'Quần & Chân váy',
      parentId: null,
      sortOrder: 2,
    },
  ],
  'street-vibe': [
    {
      id: '40000000-0000-0000-0000-000000000003',
      slug: 'ao-street',
      name: 'Áo Streetwear',
      parentId: null,
      sortOrder: 1,
    },
    {
      id: '40000000-0000-0000-0000-000000000004',
      slug: 'quan-cargo',
      name: 'Quần Cargo',
      parentId: null,
      sortOrder: 2,
    },
  ],
};

const SEED_PRODUCTS: Record<string, StorefrontProductDetail[]> = {
  'urban-basic': [
    {
      id: '50000000-0000-0000-0000-000000000001',
      slug: 'ao-so-mi-linen-trang',
      name: 'Áo sơ mi Linen Trắng Ngà',
      description:
        'Chất liệu linen pha cotton thoáng mát đi làm mùa hè, form vừa lịch sự, dễ phối cùng quần tây hoặc chân váy midi.',
      category: {
        id: '40000000-0000-0000-0000-000000000001',
        slug: 'ao-cong-so',
        name: 'Áo công sở',
      },
      garmentCategory: 'TOP',
      colorFamily: 'NEUTRAL',
      fitType: 'REGULAR',
      arReady: true,
      minPriceVnd: 389000,
      maxPriceVnd: 389000,
      totalAvailableQty: 20,
      primaryImage: '/tenants/urban-basic/products/ub_sm_01.webp',
      colors: [{ name: 'Trắng ngà', hex: '#F5F2EB' }],
      sizes: ['M', 'L'],
      attributes: {
        sub_category: 'so_mi',
        material: ['Linen', 'Cotton'],
        style_tags: ['minimalist', 'smart_casual'],
      },
      sizeChartJson: {
        S: { h: [155, 164], w: [45, 53] },
        M: { h: [162, 170], w: [52, 61] },
        L: { h: [168, 176], w: [60, 70] },
        XL: { h: [174, 182], w: [69, 80] },
      },
      images: [
        {
          id: 'ub-img-1',
          storagePath: '/tenants/urban-basic/products/ub_sm_01.webp',
          isPrimary: true,
          isFlatlay: true,
          isTryonReady: true,
          sortOrder: 0,
        },
      ],
      variants: [
        {
          id: '60000000-0000-0000-0000-000000000001',
          sku: 'UB-SM-TRANG-M',
          colorName: 'Trắng ngà',
          colorHex: '#F5F2EB',
          size: 'M',
          priceVnd: 389000,
          onHandQty: 12,
          reservedQty: 0,
          availableQty: 12,
        },
        {
          id: '60000000-0000-0000-0000-000000000002',
          sku: 'UB-SM-TRANG-L',
          colorName: 'Trắng ngà',
          colorHex: '#F5F2EB',
          size: 'L',
          priceVnd: 389000,
          onHandQty: 8,
          reservedQty: 0,
          availableQty: 8,
        },
      ],
      pairedProducts: [
        {
          id: '50000000-0000-0000-0000-000000000002',
          slug: 'quan-tay-ong-dung-be',
          name: 'Quần tây ống đứng màu Be',
          garmentCategory: 'BOTTOM',
          colorFamily: 'EARTH',
          minPriceVnd: 450000,
          totalAvailableQty: 15,
          primaryImage: '/tenants/urban-basic/products/ub_qt_01.webp',
          arReady: false,
          compatibilityScore: 0.96,
          colorHex: '#D6C4A8',
        },
      ],
    },
    {
      id: '50000000-0000-0000-0000-000000000002',
      slug: 'quan-tay-ong-dung-be',
      name: 'Quần tây ống đứng màu Be',
      description: 'Quần tây ít nhăn mặc đi họp lịch sự, ống đứng tôn dáng công sở.',
      category: {
        id: '40000000-0000-0000-0000-000000000002',
        slug: 'quan-chan-vay',
        name: 'Quần & Chân váy',
      },
      garmentCategory: 'BOTTOM',
      colorFamily: 'EARTH',
      fitType: 'REGULAR',
      arReady: false,
      minPriceVnd: 450000,
      maxPriceVnd: 450000,
      totalAvailableQty: 15,
      primaryImage: '/tenants/urban-basic/products/ub_qt_01.webp',
      colors: [{ name: 'Be', hex: '#D6C4A8' }],
      sizes: ['M', 'L'],
      attributes: {
        sub_category: 'quan_tay',
        material: ['Kaki', 'Polyester'],
        style_tags: ['minimalist', 'smart_casual'],
      },
      sizeChartJson: {
        S: { h: [155, 164], w: [45, 53] },
        M: { h: [162, 170], w: [52, 61] },
        L: { h: [168, 176], w: [60, 70] },
      },
      images: [
        {
          id: 'ub-img-2',
          storagePath: '/tenants/urban-basic/products/ub_qt_01.webp',
          isPrimary: true,
          isFlatlay: true,
          isTryonReady: true,
          sortOrder: 0,
        },
      ],
      variants: [
        {
          id: '60000000-0000-0000-0000-000000000004',
          sku: 'SHARED-SKU-01',
          colorName: 'Be',
          colorHex: '#D6C4A8',
          size: 'M',
          priceVnd: 450000,
          onHandQty: 5,
          reservedQty: 0,
          availableQty: 5,
        },
        {
          id: '60000000-0000-0000-0000-000000000003',
          sku: 'UB-QT-BE-L',
          colorName: 'Be',
          colorHex: '#D6C4A8',
          size: 'L',
          priceVnd: 450000,
          onHandQty: 10,
          reservedQty: 0,
          availableQty: 10,
        },
      ],
      pairedProducts: [
        {
          id: '50000000-0000-0000-0000-000000000001',
          slug: 'ao-so-mi-linen-trang',
          name: 'Áo sơ mi Linen Trắng Ngà',
          garmentCategory: 'TOP',
          colorFamily: 'NEUTRAL',
          minPriceVnd: 389000,
          totalAvailableQty: 20,
          primaryImage: '/tenants/urban-basic/products/ub_sm_01.webp',
          arReady: true,
          compatibilityScore: 0.96,
          colorHex: '#F5F2EB',
        },
      ],
    },
  ],
  'street-vibe': [
    {
      id: '50000000-0000-0000-0000-000000000003',
      slug: 'hoodie-ni-bong-den',
      name: 'Hoodie nỉ bông Street Đen',
      description: 'Áo hoodie dày ấm mặc mùa đông đi học, form rộng streetwear boxy.',
      category: {
        id: '40000000-0000-0000-0000-000000000003',
        slug: 'ao-street',
        name: 'Áo Streetwear',
      },
      garmentCategory: 'TOP',
      colorFamily: 'NEUTRAL',
      fitType: 'OVERSIZE',
      arReady: true,
      minPriceVnd: 520000,
      maxPriceVnd: 520000,
      totalAvailableQty: 15,
      primaryImage: '/tenants/street-vibe/products/sv_hd_01.webp',
      colors: [{ name: 'Đen', hex: '#18181B' }],
      sizes: ['L'],
      attributes: {
        sub_category: 'hoodie',
        material: ['Nỉ bông', 'Cotton'],
        style_tags: ['streetwear'],
      },
      sizeChartJson: {
        M: { h: [162, 170], w: [52, 61] },
        L: { h: [168, 176], w: [60, 70] },
        XL: { h: [174, 182], w: [69, 80] },
      },
      images: [
        {
          id: 'sv-img-1',
          storagePath: '/tenants/street-vibe/products/sv_hd_01.webp',
          isPrimary: true,
          isFlatlay: true,
          isTryonReady: true,
          sortOrder: 0,
        },
      ],
      variants: [
        {
          id: '60000000-0000-0000-0000-000000000005',
          sku: 'SV-HD-DEN-L',
          colorName: 'Đen',
          colorHex: '#18181B',
          size: 'L',
          priceVnd: 520000,
          onHandQty: 15,
          reservedQty: 0,
          availableQty: 15,
        },
      ],
      pairedProducts: [
        {
          id: '50000000-0000-0000-0000-000000000004',
          slug: 'quan-cargo-tui-hop-den',
          name: 'Quần Cargo túi hộp Đen',
          garmentCategory: 'BOTTOM',
          colorFamily: 'NEUTRAL',
          minPriceVnd: 490000,
          totalAvailableQty: 15,
          primaryImage: '/tenants/street-vibe/products/sv_cg_01.webp',
          arReady: false,
          compatibilityScore: 0.96,
          colorHex: '#1A202C',
        },
      ],
    },
    {
      id: '50000000-0000-0000-0000-000000000004',
      slug: 'quan-cargo-tui-hop-den',
      name: 'Quần Cargo túi hộp Đen',
      description: 'Quần túi hộp ống rộng màu đen phong cách utility cá tính.',
      category: {
        id: '40000000-0000-0000-0000-000000000004',
        slug: 'quan-cargo',
        name: 'Quần Cargo',
      },
      garmentCategory: 'BOTTOM',
      colorFamily: 'NEUTRAL',
      fitType: 'RELAXED',
      arReady: false,
      minPriceVnd: 490000,
      maxPriceVnd: 490000,
      totalAvailableQty: 15,
      primaryImage: '/tenants/street-vibe/products/sv_cg_01.webp',
      colors: [{ name: 'Đen', hex: '#1A202C' }],
      sizes: ['M', 'L'],
      attributes: {
        sub_category: 'cargo',
        material: ['Kaki', 'Cotton'],
        style_tags: ['streetwear'],
      },
      sizeChartJson: {
        M: { h: [162, 170], w: [52, 61] },
        L: { h: [168, 176], w: [60, 70] },
      },
      images: [
        {
          id: 'sv-img-2',
          storagePath: '/tenants/street-vibe/products/sv_cg_01.webp',
          isPrimary: true,
          isFlatlay: true,
          isTryonReady: true,
          sortOrder: 0,
        },
      ],
      variants: [
        {
          id: '60000000-0000-0000-0000-000000000006',
          sku: 'SV-CG-DEN-M',
          colorName: 'Đen',
          colorHex: '#1A202C',
          size: 'M',
          priceVnd: 490000,
          onHandQty: 9,
          reservedQty: 0,
          availableQty: 9,
        },
        {
          id: '60000000-0000-0000-0000-000000000007',
          sku: 'SHARED-SKU-01',
          colorName: 'Đen',
          colorHex: '#1A202C',
          size: 'L',
          priceVnd: 490000,
          onHandQty: 6,
          reservedQty: 0,
          availableQty: 6,
        },
      ],
      pairedProducts: [
        {
          id: '50000000-0000-0000-0000-000000000003',
          slug: 'hoodie-ni-bong-den',
          name: 'Hoodie nỉ bông Street Đen',
          garmentCategory: 'TOP',
          colorFamily: 'NEUTRAL',
          minPriceVnd: 520000,
          totalAvailableQty: 15,
          primaryImage: '/tenants/street-vibe/products/sv_hd_01.webp',
          arReady: true,
          compatibilityScore: 0.96,
          colorHex: '#18181B',
        },
      ],
    },
  ],
};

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
  const apiData = await fetchJsonWithTimeout<Omit<StoreConfig, 'exchangeWindowDays' | 'shippingPolicyNote'>>(
    `${getApiBaseUrl()}/store/config?slug=${encodeURIComponent(normalized)}`,
    normalized,
  );

  if (apiData) {
    const preset = apiData.preset === 'street-vibe' ? 'street-vibe' : 'urban-basic';
    return {
      source: 'api',
      config: {
        ...apiData,
        preset,
        exchangeWindowDays: preset === 'street-vibe' ? 3 : 7,
        shippingPolicyNote:
          preset === 'street-vibe'
            ? 'Đồng giá ship 25.000 ₫ · Đổi size nguyên tag trong 3 ngày'
            : 'Miễn phí vận chuyển đơn từ 500.000 ₫ · Đổi size trong 7 ngày',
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
      categories: apiCategories ?? [],
      products: apiProducts,
    };
  }

  return {
    source: 'seed',
    categories: SEED_CATEGORIES[normalized] ?? [],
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
