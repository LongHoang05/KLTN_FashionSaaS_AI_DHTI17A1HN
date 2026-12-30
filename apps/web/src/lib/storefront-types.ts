export type ConsentTypeValue = 'BEHAVIOR_SESSION' | 'AR_CAMERA_LOCAL' | 'VTON_PHOTO_TEMP';
export type ConsentActionValue = 'GRANTED' | 'DENIED' | 'REVOKED';

export interface StoreThemeConfig {
  color_primary?: string;
  color_accent?: string;
  color_surface?: string;
  font_family?: string;
  logo_url?: string;
  banner_url?: string;
  mode?: 'light' | 'dark';
  home_sections?: string[];
  hero_title?: string;
  hero_subtitle?: string;
  hero_cta_label?: string;
}

export interface StoreConfig {
  tenantId: string;
  slug: string;
  name: string;
  themeConfig: StoreThemeConfig;
  contactPhone: string | null;
  contactEmail: string | null;
  exchangeWindowDays: number;
  shippingPolicyNote: string;
}

export interface StorefrontCategory {
  id: string;
  slug: string;
  name: string;
  parentId: string | null;
  sortOrder: number;
}

export interface ProductVariantItem {
  id: string;
  sku: string;
  colorName: string;
  colorHex: string | null;
  size: string;
  priceVnd: number;
  onHandQty: number;
  reservedQty: number;
  availableQty: number;
}

export interface ProductImageItem {
  id: string;
  storagePath: string;
  isPrimary: boolean;
  isFlatlay: boolean;
  isTryonReady: boolean;
  sortOrder: number;
}

export interface SizeChartRange {
  h: [number, number];
  w: [number, number];
}

export type SizeChartMap = Record<string, SizeChartRange>;

export interface StorefrontProductSummary {
  id: string;
  slug: string;
  name: string;
  category: { id: string; slug: string; name: string };
  garmentCategory: 'TOP' | 'BOTTOM' | 'ONE_PIECE' | 'OTHER';
  colorFamily: 'NEUTRAL' | 'EARTH' | 'COOL' | 'WARM' | 'PASTEL';
  fitType: 'SLIM' | 'REGULAR' | 'RELAXED' | 'OVERSIZE';
  supportsTryon?: boolean;
  arReady: boolean;
  minPriceVnd: number;
  maxPriceVnd: number;
  totalAvailableQty: number;
  primaryImage: string | null;
  colors: Array<{ name: string; hex: string | null }>;
  sizes: string[];
  attributes: Record<string, unknown>;
}

export interface PairedProductSuggestion {
  id: string;
  slug: string;
  name: string;
  garmentCategory: 'TOP' | 'BOTTOM' | 'ONE_PIECE' | 'OTHER';
  colorFamily: string;
  supportsTryon?: boolean;
  minPriceVnd: number;
  totalAvailableQty: number;
  primaryImage: string | null;
  arReady: boolean;
  compatibilityScore: number;
  colorHex: string | null;
}

export interface StorefrontProductDetail extends StorefrontProductSummary {
  description: string;
  sizeChartJson: SizeChartMap;
  images: ProductImageItem[];
  variants: ProductVariantItem[];
  pairedProducts: PairedProductSuggestion[];
}

export interface LocalCartItem {
  variantId: string;
  productId: string;
  productSlug: string;
  productName: string;
  sku: string;
  colorName: string;
  colorHex: string | null;
  size: string;
  priceVnd: number;
  qty: number;
  maxQty: number;
  thumbnailUrl?: string | null;
}
