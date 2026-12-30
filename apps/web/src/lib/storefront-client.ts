import type {
  StoreConfig,
  StorefrontCategory,
  StorefrontProductDetail,
  StorefrontProductSummary,
} from './storefront-types';

/**
 * Unified 05 fashion categories (DESIGN.md v2.0 & PRODUCT_AND_SCREENS.md).
 * 70–80% apparel (supportsTryon=true) + 20–30% footwear/bags/jewelry (supportsTryon=false).
 */
export const DEFAULT_STOREFRONT_CATEGORIES: StorefrontCategory[] = [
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

/**
 * Seed catalog mirroring infra/sql/002_seed_shop_a_b.sql — used ONLY as a graceful
 * fallback when the NestJS API / PostgreSQL 16 Docker stack is offline in local dev.
 * Both sample tenants share the single neutral minimalist editorial base theme;
 * visual customization is driven dynamically by tenants.theme_config from SCR-14.
 */
const SEED_STORES: Record<string, StoreConfig> = {
  'urban-basic': {
    tenantId: 'aaaaaaaa-0000-0000-0000-000000000001',
    slug: 'urban-basic',
    name: 'Urban Basic',
    themeConfig: {
      home_sections: ['hero', 'catalog', 'ai-stylist', 'policy'],
      hero_title: 'Tối giản cho mỗi ngày.',
      hero_subtitle:
        'Trang phục thiết yếu từ linen, cotton và phụ kiện tinh giản — kết hợp AI Stylist & thử đồ AR/VTON cho danh mục quần áo.',
      hero_cta_label: 'Khám phá bộ sưu tập',
      banner_url: '/images/storefront/hero-editorial.jpg',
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
    themeConfig: {
      home_sections: ['hero', 'catalog', 'ai-stylist', 'policy'],
      hero_title: 'Phom dáng hiện đại.',
      hero_subtitle:
        'Thiết kế đương đại từ áo khoác, quần cargo đến giày dép và phụ kiện — dùng chung nền tảng Theme Engine tùy biến động.',
      hero_cta_label: 'Xem sản phẩm mới',
      banner_url: '/images/storefront/hero-editorial.jpg',
    },
    contactPhone: '0900000003',
    contactEmail: 'admin@street-vibe.local',
    exchangeWindowDays: 3,
    shippingPolicyNote: 'Đồng giá ship 25.000 ₫ · Đổi size nguyên tag trong 3 ngày',
  },
};

const STANDARD_APPAREL_SIZE_CHART = {
  S: { h: [155, 164] as [number, number], w: [45, 53] as [number, number] },
  M: { h: [162, 170] as [number, number], w: [52, 61] as [number, number] },
  L: { h: [168, 176] as [number, number], w: [60, 70] as [number, number] },
  XL: { h: [174, 182] as [number, number], w: [69, 80] as [number, number] },
};

const SEED_PRODUCTS: Record<string, StorefrontProductDetail[]> = {
  'urban-basic': [
    // --- 70% Quần áo (7/10 sản phẩm, supportsTryon: true) ---
    {
      id: '50000000-0000-0000-0000-000000000001',
      slug: 'ao-so-mi-linen-trang',
      name: 'Áo sơ mi Linen Trắng Ngà',
      description:
        'Chất liệu linen pha cotton thoáng nhẹ cho ngày làm việc và dạo phố, dễ phối cùng quần tây, chân váy midi và phụ kiện tối giản.',
      category: { id: 'cat-ao', slug: 'ao', name: 'Áo' },
      garmentCategory: 'TOP',
      colorFamily: 'NEUTRAL',
      fitType: 'REGULAR',
      supportsTryon: true,
      arReady: true,
      minPriceVnd: 389000,
      maxPriceVnd: 389000,
      totalAvailableQty: 20,
      primaryImage: '/images/storefront/product-linen-shirt.jpg',
      colors: [
        { name: 'Trắng ngà', hex: '#F5F2EB' },
        { name: 'Xanh nhạt', hex: '#CBD5E1' },
      ],
      sizes: ['S', 'M', 'L', 'XL'],
      attributes: {
        sub_category: 'so_mi',
        supports_tryon: true,
        material: ['Linen', 'Cotton'],
        style_tags: ['minimalist', 'smart_casual'],
      },
      sizeChartJson: STANDARD_APPAREL_SIZE_CHART,
      images: [
        {
          id: 'ub-img-1',
          storagePath: '/images/storefront/product-linen-shirt.jpg',
          isPrimary: true,
          isFlatlay: true,
          isTryonReady: true,
          sortOrder: 0,
        },
        {
          id: 'ub-img-1b',
          storagePath: '/images/storefront/ai-outfit-lookbook.jpg',
          isPrimary: false,
          isFlatlay: false,
          isTryonReady: false,
          sortOrder: 1,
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
          supportsTryon: true,
          minPriceVnd: 450000,
          totalAvailableQty: 15,
          primaryImage: '/images/storefront/product-beige-trousers.jpg',
          arReady: false,
          compatibilityScore: 0.96,
          colorHex: '#D6C4A8',
        },
        {
          id: '50000000-0000-0000-0000-000000000008',
          slug: 'giay-loafer-da-mem',
          name: 'Giày Loafer Da Mềm Tối Giản',
          garmentCategory: 'OTHER',
          colorFamily: 'NEUTRAL',
          supportsTryon: false,
          minPriceVnd: 890000,
          totalAvailableQty: 12,
          primaryImage: '/images/storefront/product-tote-loafers.jpg',
          arReady: false,
          compatibilityScore: 0.92,
          colorHex: '#3F3F46',
        },
        {
          id: '50000000-0000-0000-0000-000000000010',
          slug: 'dong-ho-vong-tay-minimal',
          name: 'Đồng hồ & Vòng tay Minimal',
          garmentCategory: 'OTHER',
          colorFamily: 'NEUTRAL',
          supportsTryon: false,
          minPriceVnd: 1150000,
          totalAvailableQty: 9,
          primaryImage: '/images/storefront/product-watch-jewelry.jpg',
          arReady: false,
          compatibilityScore: 0.9,
          colorHex: '#A1A1AA',
        },
      ],
    },
    {
      id: '50000000-0000-0000-0000-000000000005',
      slug: 'ao-polo-pique-navy',
      name: 'Áo Polo Piqué Xanh Navy',
      description:
        'Vải cotton piqué đứng phom, cổ bẻ chỉn chu, phù hợp đi làm năng động hoặc cuối tuần.',
      category: { id: 'cat-ao', slug: 'ao', name: 'Áo' },
      garmentCategory: 'TOP',
      colorFamily: 'COOL',
      fitType: 'REGULAR',
      supportsTryon: true,
      arReady: true,
      minPriceVnd: 349000,
      maxPriceVnd: 349000,
      totalAvailableQty: 18,
      primaryImage: '/images/storefront/product-navy-polo.jpg',
      colors: [
        { name: 'Xanh Navy', hex: '#1E293B' },
        { name: 'Trắng', hex: '#FFFFFF' },
      ],
      sizes: ['S', 'M', 'L', 'XL'],
      attributes: {
        sub_category: 'polo',
        supports_tryon: true,
        material: ['Cotton Piqué'],
        style_tags: ['smart_casual', 'minimalist'],
      },
      sizeChartJson: STANDARD_APPAREL_SIZE_CHART,
      images: [
        {
          id: 'ub-img-polo-1',
          storagePath: '/images/storefront/product-navy-polo.jpg',
          isPrimary: true,
          isFlatlay: true,
          isTryonReady: true,
          sortOrder: 0,
        },
      ],
      variants: [
        {
          id: '60000000-0000-0000-0000-000000000011',
          sku: 'UB-PL-NAVY-M',
          colorName: 'Xanh Navy',
          colorHex: '#1E293B',
          size: 'M',
          priceVnd: 349000,
          onHandQty: 10,
          reservedQty: 0,
          availableQty: 10,
        },
        {
          id: '60000000-0000-0000-0000-000000000012',
          sku: 'UB-PL-NAVY-L',
          colorName: 'Xanh Navy',
          colorHex: '#1E293B',
          size: 'L',
          priceVnd: 349000,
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
          supportsTryon: true,
          minPriceVnd: 450000,
          totalAvailableQty: 15,
          primaryImage: '/images/storefront/product-beige-trousers.jpg',
          arReady: false,
          compatibilityScore: 0.94,
          colorHex: '#D6C4A8',
        },
      ],
    },
    {
      id: '50000000-0000-0000-0000-000000000002',
      slug: 'quan-tay-ong-dung-be',
      name: 'Quần tây ống đứng màu Be',
      description: 'Quần tây ít nhăn mặc đi họp lịch sự, ống đứng tôn dáng công sở.',
      category: { id: 'cat-quan-vay', slug: 'quan-vay', name: 'Quần & Váy' },
      garmentCategory: 'BOTTOM',
      colorFamily: 'EARTH',
      fitType: 'REGULAR',
      supportsTryon: true,
      arReady: false,
      minPriceVnd: 450000,
      maxPriceVnd: 450000,
      totalAvailableQty: 15,
      primaryImage: '/images/storefront/product-beige-trousers.jpg',
      colors: [{ name: 'Be', hex: '#D6C4A8' }],
      sizes: ['M', 'L'],
      attributes: {
        sub_category: 'quan_tay',
        supports_tryon: true,
        material: ['Kaki', 'Polyester'],
        style_tags: ['minimalist', 'smart_casual'],
      },
      sizeChartJson: STANDARD_APPAREL_SIZE_CHART,
      images: [
        {
          id: 'ub-img-2',
          storagePath: '/images/storefront/product-beige-trousers.jpg',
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
          supportsTryon: true,
          minPriceVnd: 389000,
          totalAvailableQty: 20,
          primaryImage: '/images/storefront/product-linen-shirt.jpg',
          arReady: true,
          compatibilityScore: 0.96,
          colorHex: '#F5F2EB',
        },
      ],
    },
    {
      id: '50000000-0000-0000-0000-000000000006',
      slug: 'chan-vay-midi-xep-ly-kem',
      name: 'Chân váy Midi Xếp Ly Kem',
      description:
        'Chân váy dáng midi rủ nhẹ, đường xếp ly thanh lịch phù hợp phối cùng áo sơ mi hoặc polo ôm vừa.',
      category: { id: 'cat-quan-vay', slug: 'quan-vay', name: 'Quần & Váy' },
      garmentCategory: 'BOTTOM',
      colorFamily: 'NEUTRAL',
      fitType: 'RELAXED',
      supportsTryon: true,
      arReady: false,
      minPriceVnd: 420000,
      maxPriceVnd: 420000,
      totalAvailableQty: 14,
      primaryImage: '/images/storefront/product-midi-skirt.jpg',
      colors: [{ name: 'Kem', hex: '#EDE8DC' }],
      sizes: ['S', 'M', 'L'],
      attributes: {
        sub_category: 'chan_vay',
        supports_tryon: true,
        material: ['Polyester pha cotton'],
        style_tags: ['minimalist', 'editorial'],
      },
      sizeChartJson: STANDARD_APPAREL_SIZE_CHART,
      images: [
        {
          id: 'ub-img-skirt-1',
          storagePath: '/images/storefront/product-midi-skirt.jpg',
          isPrimary: true,
          isFlatlay: true,
          isTryonReady: true,
          sortOrder: 0,
        },
      ],
      variants: [
        {
          id: '60000000-0000-0000-0000-000000000013',
          sku: 'UB-CV-KEM-S',
          colorName: 'Kem',
          colorHex: '#EDE8DC',
          size: 'S',
          priceVnd: 420000,
          onHandQty: 6,
          reservedQty: 0,
          availableQty: 6,
        },
        {
          id: '60000000-0000-0000-0000-000000000014',
          sku: 'UB-CV-KEM-M',
          colorName: 'Kem',
          colorHex: '#EDE8DC',
          size: 'M',
          priceVnd: 420000,
          onHandQty: 8,
          reservedQty: 0,
          availableQty: 8,
        },
      ],
      pairedProducts: [
        {
          id: '50000000-0000-0000-0000-000000000001',
          slug: 'ao-so-mi-linen-trang',
          name: 'Áo sơ mi Linen Trắng Ngà',
          garmentCategory: 'TOP',
          colorFamily: 'NEUTRAL',
          supportsTryon: true,
          minPriceVnd: 389000,
          totalAvailableQty: 20,
          primaryImage: '/images/storefront/product-linen-shirt.jpg',
          arReady: true,
          compatibilityScore: 0.95,
          colorHex: '#F5F2EB',
        },
      ],
    },
    {
      id: '50000000-0000-0000-0000-000000000007',
      slug: 'ao-khoac-minimal-editorial',
      name: 'Áo khoác Dáng Suông Editorial',
      description:
        'Phom vai xuôi gọn gàng, dễ mặc layer theo mùa thu đông, hỗ trợ thử đồ AR & FASHN VTON v1.5.',
      category: { id: 'cat-ao', slug: 'ao', name: 'Áo' },
      garmentCategory: 'TOP',
      colorFamily: 'NEUTRAL',
      fitType: 'RELAXED',
      supportsTryon: true,
      arReady: true,
      minPriceVnd: 790000,
      maxPriceVnd: 790000,
      totalAvailableQty: 11,
      primaryImage: '/images/storefront/hero-editorial.jpg',
      colors: [{ name: 'Xám than', hex: '#27272A' }],
      sizes: ['M', 'L'],
      attributes: {
        sub_category: 'ao_khoac',
        supports_tryon: true,
        material: ['Wool blend'],
        style_tags: ['editorial', 'minimalist'],
      },
      sizeChartJson: STANDARD_APPAREL_SIZE_CHART,
      images: [
        {
          id: 'ub-img-coat-1',
          storagePath: '/images/storefront/hero-editorial.jpg',
          isPrimary: true,
          isFlatlay: false,
          isTryonReady: true,
          sortOrder: 0,
        },
      ],
      variants: [
        {
          id: '60000000-0000-0000-0000-000000000015',
          sku: 'UB-AK-XAM-M',
          colorName: 'Xám than',
          colorHex: '#27272A',
          size: 'M',
          priceVnd: 790000,
          onHandQty: 6,
          reservedQty: 0,
          availableQty: 6,
        },
        {
          id: '60000000-0000-0000-0000-000000000016',
          sku: 'UB-AK-XAM-L',
          colorName: 'Xám than',
          colorHex: '#27272A',
          size: 'L',
          priceVnd: 790000,
          onHandQty: 5,
          reservedQty: 0,
          availableQty: 5,
        },
      ],
      pairedProducts: [
        {
          id: '50000000-0000-0000-0000-000000000009',
          slug: 'tui-tote-da-cong-so',
          name: 'Túi Tote Da Công Sở',
          garmentCategory: 'OTHER',
          colorFamily: 'NEUTRAL',
          supportsTryon: false,
          minPriceVnd: 680000,
          totalAvailableQty: 10,
          primaryImage: '/images/storefront/product-tote-loafers.jpg',
          arReady: false,
          compatibilityScore: 0.91,
          colorHex: '#18181B',
        },
      ],
    },
    {
      id: '50000000-0000-0000-0000-000000000011',
      slug: 'ao-so-mi-oversize-lookbook',
      name: 'Áo Sơ Mi Dáng Rộng Phối Layer',
      description:
        'Thiết kế tối giản phù hợp phối cùng quần suông, túi tote và giày loafer da mềm.',
      category: { id: 'cat-ao', slug: 'ao', name: 'Áo' },
      garmentCategory: 'TOP',
      colorFamily: 'NEUTRAL',
      fitType: 'OVERSIZE',
      supportsTryon: true,
      arReady: true,
      minPriceVnd: 410000,
      maxPriceVnd: 410000,
      totalAvailableQty: 16,
      primaryImage: '/images/storefront/ai-outfit-lookbook.jpg',
      colors: [{ name: 'Trắng', hex: '#F8FAFC' }],
      sizes: ['M', 'L'],
      attributes: {
        sub_category: 'so_mi',
        supports_tryon: true,
        material: ['Cotton'],
        style_tags: ['minimalist', 'layer'],
      },
      sizeChartJson: STANDARD_APPAREL_SIZE_CHART,
      images: [
        {
          id: 'ub-img-lb-1',
          storagePath: '/images/storefront/ai-outfit-lookbook.jpg',
          isPrimary: true,
          isFlatlay: false,
          isTryonReady: true,
          sortOrder: 0,
        },
      ],
      variants: [
        {
          id: '60000000-0000-0000-0000-000000000017',
          sku: 'UB-SM-OVS-M',
          colorName: 'Trắng',
          colorHex: '#F8FAFC',
          size: 'M',
          priceVnd: 410000,
          onHandQty: 9,
          reservedQty: 0,
          availableQty: 9,
        },
        {
          id: '60000000-0000-0000-0000-000000000018',
          sku: 'UB-SM-OVS-L',
          colorName: 'Trắng',
          colorHex: '#F8FAFC',
          size: 'L',
          priceVnd: 410000,
          onHandQty: 7,
          reservedQty: 0,
          availableQty: 7,
        },
      ],
      pairedProducts: [
        {
          id: '50000000-0000-0000-0000-000000000006',
          slug: 'chan-vay-midi-xep-ly-kem',
          name: 'Chân váy Midi Xếp Ly Kem',
          garmentCategory: 'BOTTOM',
          colorFamily: 'NEUTRAL',
          supportsTryon: true,
          minPriceVnd: 420000,
          totalAvailableQty: 14,
          primaryImage: '/images/storefront/product-midi-skirt.jpg',
          arReady: false,
          compatibilityScore: 0.93,
          colorHex: '#EDE8DC',
        },
      ],
    },
    {
      id: '50000000-0000-0000-0000-000000000012',
      slug: 'quan-au-ong-suong-toi-gian',
      name: 'Quần Âu Ống Suông Tối Giản',
      description:
        'Dáng ống suông thanh lịch, chất vải mềm giữ nếp tốt, hỗ trợ thử đồ AI (FASHN VTON v1.5).',
      category: { id: 'cat-quan-vay', slug: 'quan-vay', name: 'Quần & Váy' },
      garmentCategory: 'BOTTOM',
      colorFamily: 'NEUTRAL',
      fitType: 'RELAXED',
      supportsTryon: true,
      arReady: false,
      minPriceVnd: 480000,
      maxPriceVnd: 480000,
      totalAvailableQty: 13,
      primaryImage: '/images/storefront/product-beige-trousers.jpg',
      colors: [{ name: 'Nâu cát', hex: '#C2B299' }],
      sizes: ['S', 'M', 'L'],
      attributes: {
        sub_category: 'quan_au',
        supports_tryon: true,
        material: ['Polyester blend'],
        style_tags: ['minimalist', 'office'],
      },
      sizeChartJson: STANDARD_APPAREL_SIZE_CHART,
      images: [
        {
          id: 'ub-img-tr-2',
          storagePath: '/images/storefront/product-beige-trousers.jpg',
          isPrimary: true,
          isFlatlay: true,
          isTryonReady: true,
          sortOrder: 0,
        },
      ],
      variants: [
        {
          id: '60000000-0000-0000-0000-000000000019',
          sku: 'UB-QA-CAT-M',
          colorName: 'Nâu cát',
          colorHex: '#C2B299',
          size: 'M',
          priceVnd: 480000,
          onHandQty: 7,
          reservedQty: 0,
          availableQty: 7,
        },
        {
          id: '60000000-0000-0000-0000-000000000020',
          sku: 'UB-QA-CAT-L',
          colorName: 'Nâu cát',
          colorHex: '#C2B299',
          size: 'L',
          priceVnd: 480000,
          onHandQty: 6,
          reservedQty: 0,
          availableQty: 6,
        },
      ],
      pairedProducts: [
        {
          id: '50000000-0000-0000-0000-000000000005',
          slug: 'ao-polo-pique-navy',
          name: 'Áo Polo Piqué Xanh Navy',
          garmentCategory: 'TOP',
          colorFamily: 'COOL',
          supportsTryon: true,
          minPriceVnd: 349000,
          totalAvailableQty: 18,
          primaryImage: '/images/storefront/product-navy-polo.jpg',
          arReady: true,
          compatibilityScore: 0.94,
          colorHex: '#1E293B',
        },
      ],
    },
    // --- 30% Giày dép, Túi xách, Trang sức & Đồng hồ (3/10 sản phẩm, supportsTryon: false) ---
    {
      id: '50000000-0000-0000-0000-000000000008',
      slug: 'giay-loafer-da-mem',
      name: 'Giày Loafer Da Mềm Tối Giản',
      description:
        'Giày loafer mũi tròn thanh lịch, đế cao su êm chân. Vẫn hỗ trợ tìm kiếm ảnh (FashionCLIP) và gợi ý phối đồ trong AI Stylist.',
      category: { id: 'cat-giay-dep', slug: 'giay-dep', name: 'Giày dép' },
      garmentCategory: 'OTHER',
      colorFamily: 'NEUTRAL',
      fitType: 'REGULAR',
      supportsTryon: false,
      arReady: false,
      minPriceVnd: 890000,
      maxPriceVnd: 890000,
      totalAvailableQty: 12,
      primaryImage: '/images/storefront/product-tote-loafers.jpg',
      colors: [{ name: 'Đen', hex: '#18181B' }],
      sizes: ['38', '39', '40', '41', '42'],
      attributes: {
        sub_category: 'giay_loafer',
        supports_tryon: false,
        material: ['Da tổng hợp cao cấp'],
        style_tags: ['minimalist', 'office'],
      },
      sizeChartJson: {},
      images: [
        {
          id: 'ub-img-loafers-1',
          storagePath: '/images/storefront/product-tote-loafers.jpg',
          isPrimary: true,
          isFlatlay: false,
          isTryonReady: false,
          sortOrder: 0,
        },
      ],
      variants: [
        {
          id: '60000000-0000-0000-0000-000000000021',
          sku: 'UB-GL-DEN-39',
          colorName: 'Đen',
          colorHex: '#18181B',
          size: '39',
          priceVnd: 890000,
          onHandQty: 6,
          reservedQty: 0,
          availableQty: 6,
        },
        {
          id: '60000000-0000-0000-0000-000000000022',
          sku: 'UB-GL-DEN-41',
          colorName: 'Đen',
          colorHex: '#18181B',
          size: '41',
          priceVnd: 890000,
          onHandQty: 6,
          reservedQty: 0,
          availableQty: 6,
        },
      ],
      pairedProducts: [
        {
          id: '50000000-0000-0000-0000-000000000002',
          slug: 'quan-tay-ong-dung-be',
          name: 'Quần tây ống đứng màu Be',
          garmentCategory: 'BOTTOM',
          colorFamily: 'EARTH',
          supportsTryon: true,
          minPriceVnd: 450000,
          totalAvailableQty: 15,
          primaryImage: '/images/storefront/product-beige-trousers.jpg',
          arReady: false,
          compatibilityScore: 0.93,
          colorHex: '#D6C4A8',
        },
      ],
    },
    {
      id: '50000000-0000-0000-0000-000000000009',
      slug: 'tui-tote-da-cong-so',
      name: 'Túi Tote Da Công Sở',
      description:
        'Túi tote cỡ vừa đựng vừa laptop 14 inch, phom đứng tinh giản. Vẫn hỗ trợ tìm kiếm ảnh (FashionCLIP) và AI Stylist phối đồ.',
      category: { id: 'cat-tui-xach', slug: 'tui-xach', name: 'Túi xách' },
      garmentCategory: 'OTHER',
      colorFamily: 'NEUTRAL',
      fitType: 'REGULAR',
      supportsTryon: false,
      arReady: false,
      minPriceVnd: 680000,
      maxPriceVnd: 680000,
      totalAvailableQty: 10,
      primaryImage: '/images/storefront/product-tote-loafers.jpg',
      colors: [{ name: 'Nâu trầm', hex: '#52525B' }],
      sizes: ['Freesize'],
      attributes: {
        sub_category: 'tui_tote',
        supports_tryon: false,
        material: ['Da microfiber'],
        style_tags: ['minimalist', 'office'],
      },
      sizeChartJson: {},
      images: [
        {
          id: 'ub-img-tote-1',
          storagePath: '/images/storefront/product-tote-loafers.jpg',
          isPrimary: true,
          isFlatlay: false,
          isTryonReady: false,
          sortOrder: 0,
        },
      ],
      variants: [
        {
          id: '60000000-0000-0000-0000-000000000023',
          sku: 'UB-TT-NAU-FS',
          colorName: 'Nâu trầm',
          colorHex: '#52525B',
          size: 'Freesize',
          priceVnd: 680000,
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
          supportsTryon: true,
          minPriceVnd: 389000,
          totalAvailableQty: 20,
          primaryImage: '/images/storefront/product-linen-shirt.jpg',
          arReady: true,
          compatibilityScore: 0.92,
          colorHex: '#F5F2EB',
        },
      ],
    },
    {
      id: '50000000-0000-0000-0000-000000000010',
      slug: 'dong-ho-vong-tay-minimal',
      name: 'Đồng hồ & Vòng tay Minimal',
      description:
        'Bộ phụ kiện đồng hồ mặt tròn tối giản kết hợp vòng tay mảnh. Hỗ trợ tìm kiếm ảnh (FashionCLIP) và gợi ý phối set hoàn chỉnh cùng AI Stylist.',
      category: {
        id: 'cat-trang-suc',
        slug: 'trang-suc-dong-ho',
        name: 'Trang sức & Đồng hồ',
      },
      garmentCategory: 'OTHER',
      colorFamily: 'NEUTRAL',
      fitType: 'REGULAR',
      supportsTryon: false,
      arReady: false,
      minPriceVnd: 1150000,
      maxPriceVnd: 1150000,
      totalAvailableQty: 9,
      primaryImage: '/images/storefront/product-watch-jewelry.jpg',
      colors: [{ name: 'Bạc', hex: '#A1A1AA' }],
      sizes: ['Freesize'],
      attributes: {
        sub_category: 'dong_ho_trang_suc',
        supports_tryon: false,
        material: ['Thép không gỉ 316L'],
        style_tags: ['minimalist', 'accessory'],
      },
      sizeChartJson: {},
      images: [
        {
          id: 'ub-img-watch-1',
          storagePath: '/images/storefront/product-watch-jewelry.jpg',
          isPrimary: true,
          isFlatlay: false,
          isTryonReady: false,
          sortOrder: 0,
        },
      ],
      variants: [
        {
          id: '60000000-0000-0000-0000-000000000024',
          sku: 'UB-DH-BAC-FS',
          colorName: 'Bạc',
          colorHex: '#A1A1AA',
          size: 'Freesize',
          priceVnd: 1150000,
          onHandQty: 9,
          reservedQty: 0,
          availableQty: 9,
        },
      ],
      pairedProducts: [
        {
          id: '50000000-0000-0000-0000-000000000001',
          slug: 'ao-so-mi-linen-trang',
          name: 'Áo sơ mi Linen Trắng Ngà',
          garmentCategory: 'TOP',
          colorFamily: 'NEUTRAL',
          supportsTryon: true,
          minPriceVnd: 389000,
          totalAvailableQty: 20,
          primaryImage: '/images/storefront/product-linen-shirt.jpg',
          arReady: true,
          compatibilityScore: 0.91,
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
      category: { id: 'cat-ao', slug: 'ao', name: 'Áo' },
      garmentCategory: 'TOP',
      colorFamily: 'NEUTRAL',
      fitType: 'OVERSIZE',
      supportsTryon: true,
      arReady: true,
      minPriceVnd: 520000,
      maxPriceVnd: 520000,
      totalAvailableQty: 15,
      primaryImage: '/images/storefront/hero-editorial.jpg',
      colors: [{ name: 'Đen', hex: '#18181B' }],
      sizes: ['L'],
      attributes: {
        sub_category: 'hoodie',
        supports_tryon: true,
        material: ['Nỉ bông', 'Cotton'],
        style_tags: ['streetwear'],
      },
      sizeChartJson: STANDARD_APPAREL_SIZE_CHART,
      images: [
        {
          id: 'sv-img-1',
          storagePath: '/images/storefront/hero-editorial.jpg',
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
          supportsTryon: true,
          minPriceVnd: 490000,
          totalAvailableQty: 15,
          primaryImage: '/images/storefront/product-beige-trousers.jpg',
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
      category: { id: 'cat-quan-vay', slug: 'quan-vay', name: 'Quần & Váy' },
      garmentCategory: 'BOTTOM',
      colorFamily: 'NEUTRAL',
      fitType: 'RELAXED',
      supportsTryon: true,
      arReady: false,
      minPriceVnd: 490000,
      maxPriceVnd: 490000,
      totalAvailableQty: 15,
      primaryImage: '/images/storefront/product-beige-trousers.jpg',
      colors: [{ name: 'Đen', hex: '#1A202C' }],
      sizes: ['M', 'L'],
      attributes: {
        sub_category: 'cargo',
        supports_tryon: true,
        material: ['Kaki', 'Cotton'],
        style_tags: ['streetwear'],
      },
      sizeChartJson: STANDARD_APPAREL_SIZE_CHART,
      images: [
        {
          id: 'sv-img-2',
          storagePath: '/images/storefront/product-beige-trousers.jpg',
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
          supportsTryon: true,
          minPriceVnd: 520000,
          totalAvailableQty: 15,
          primaryImage: '/images/storefront/hero-editorial.jpg',
          arReady: true,
          compatibilityScore: 0.96,
          colorHex: '#18181B',
        },
      ],
    },
    {
      id: '50000000-0000-0000-0000-000000000021',
      slug: 'tui-tote-utility-street',
      name: 'Túi Tote Utility Tối Giản',
      description: 'Túi tote form cứng cáp dễ phối streetwear, không hỗ trợ thử đồ ảo.',
      category: { id: 'cat-tui-xach', slug: 'tui-xach', name: 'Túi xách' },
      garmentCategory: 'OTHER',
      colorFamily: 'NEUTRAL',
      fitType: 'REGULAR',
      supportsTryon: false,
      arReady: false,
      minPriceVnd: 450000,
      maxPriceVnd: 450000,
      totalAvailableQty: 11,
      primaryImage: '/images/storefront/product-tote-loafers.jpg',
      colors: [{ name: 'Đen', hex: '#18181B' }],
      sizes: ['Freesize'],
      attributes: {
        sub_category: 'tui_tote',
        supports_tryon: false,
        material: ['Canvas dày'],
        style_tags: ['streetwear'],
      },
      sizeChartJson: {},
      images: [
        {
          id: 'sv-img-tote-1',
          storagePath: '/images/storefront/product-tote-loafers.jpg',
          isPrimary: true,
          isFlatlay: false,
          isTryonReady: false,
          sortOrder: 0,
        },
      ],
      variants: [
        {
          id: '60000000-0000-0000-0000-000000000025',
          sku: 'SV-TT-DEN-FS',
          colorName: 'Đen',
          colorHex: '#18181B',
          size: 'Freesize',
          priceVnd: 450000,
          onHandQty: 11,
          reservedQty: 0,
          availableQty: 11,
        },
      ],
      pairedProducts: [],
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
