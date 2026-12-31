import type { StylistProductCard } from '@kltn/contracts/sse-events';
import { isProductArReady, supportsVirtualTryOn } from '@/lib/format';
import type { StorefrontProductSummary } from '@/lib/storefront-types';

export interface CitationItem {
  documentName: string;
  pageNumber: number;
  excerpt: string;
}

export interface RecommendedItem {
  productId: string;
  slug: string;
  name: string;
  priceVnd: number;
  thumbnailUrl: string | null;
  availableQty: number;
  garmentCategory: 'TOP' | 'BOTTOM' | 'ONE_PIECE' | 'OTHER';
  supportsTryon: boolean;
  arReady: boolean;
  recommendedSize?: string;
  colors: Array<{ name: string; hex: string | null }>;
  sizes: string[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  toolBadges?: string[];
  citations?: CitationItem[];
  products?: RecommendedItem[];
  isStreaming?: boolean;
  isFallback?: boolean;
  disclaimer?: string;
}

export function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function normalizeVietnamese(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function fromSseProductCard(card: StylistProductCard): RecommendedItem {
  return {
    productId: card.productId,
    slug: card.slug,
    name: card.name,
    priceVnd: card.priceVnd,
    thumbnailUrl: card.thumbnailUrl || null,
    availableQty: card.availableQty,
    garmentCategory: card.arReady ? 'TOP' : 'OTHER',
    supportsTryon: card.arReady,
    arReady: card.arReady,
    recommendedSize: card.recommendedSize,
    colors: [],
    sizes: card.recommendedSize ? [card.recommendedSize] : ['Freesize'],
  };
}

export function fromCatalogProduct(product: StorefrontProductSummary): RecommendedItem {
  const canTryOn = supportsVirtualTryOn(product);
  return {
    productId: product.id,
    slug: product.slug,
    name: product.name,
    priceVnd: product.minPriceVnd,
    thumbnailUrl: product.primaryImage,
    availableQty: product.totalAvailableQty,
    garmentCategory: product.garmentCategory,
    supportsTryon: canTryOn,
    arReady: canTryOn && isProductArReady(product.arReady, product.garmentCategory, canTryOn),
    colors: product.colors,
    sizes: product.sizes.length > 0 ? product.sizes : ['Freesize'],
  };
}
