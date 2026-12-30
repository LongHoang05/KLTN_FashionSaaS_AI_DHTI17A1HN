export function formatVnd(amount: number): string {
  return `${new Intl.NumberFormat('vi-VN').format(Math.max(0, Math.round(amount)))} ₫`;
}

export function formatCompactVnd(amount: number): string {
  if (amount >= 1_000_000) {
    return `${(amount / 1_000_000).toFixed(1).replace(/\.0$/, '')}tr`;
  }
  if (amount >= 1_000) {
    return `${Math.round(amount / 1_000)}k`;
  }
  return formatVnd(amount);
}

export function getAvailableQty(onHandQty: number, reservedQty: number): number {
  return Math.max(0, onHandQty - reservedQty);
}

/**
 * Checks whether a product supports virtual try-on (AR Overlay / FASHN VTON v1.5).
 * Clothing (TOP / BOTTOM / ONE_PIECE) defaults to true; footwear, bags, watches,
 * and jewelry MUST set supportsTryon=false (intentional scope limit of FASHN VTON v1.5).
 */
export function supportsVirtualTryOn(product: {
  supportsTryon?: boolean;
  garmentCategory: string;
  attributes?: Record<string, unknown>;
}): boolean {
  if (typeof product.supportsTryon === 'boolean') {
    return product.supportsTryon;
  }
  if (typeof product.attributes?.supports_tryon === 'boolean') {
    return product.attributes.supports_tryon;
  }
  return (
    product.garmentCategory === 'TOP' ||
    product.garmentCategory === 'BOTTOM' ||
    product.garmentCategory === 'ONE_PIECE'
  );
}

export function isProductArReady(
  isTryonReady: boolean,
  garmentCategory: string,
  supportsTryon?: boolean,
): boolean {
  if (supportsTryon === false) return false;
  return isTryonReady && garmentCategory === 'TOP';
}

export function isValidHexColor(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value.trim());
}
