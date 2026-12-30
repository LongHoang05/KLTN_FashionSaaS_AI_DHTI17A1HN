import type { LocalCartItem } from './storefront-types';

const CART_EVENT = 'kltn-cart-updated';

function getStorageKey(tenantSlug: string): string {
  return `kltn_cart_${tenantSlug}`;
}

function writeTenantCart(tenantSlug: string, next: LocalCartItem[]): LocalCartItem[] {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(getStorageKey(tenantSlug), JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(CART_EVENT, { detail: { tenantSlug } }));
  }
  return next;
}

export function readTenantCart(tenantSlug: string): LocalCartItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(getStorageKey(tenantSlug));
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as LocalCartItem[]) : [];
  } catch {
    return [];
  }
}

export function addToTenantCart(tenantSlug: string, item: LocalCartItem): LocalCartItem[] {
  const current = readTenantCart(tenantSlug);
  const existingIndex = current.findIndex((entry) => entry.variantId === item.variantId);

  let next: LocalCartItem[];
  if (existingIndex >= 0) {
    next = current.map((entry, idx) => {
      if (idx !== existingIndex) return entry;
      const clampedQty = Math.min(entry.maxQty, entry.qty + item.qty);
      return { ...entry, qty: Math.max(1, clampedQty) };
    });
  } else {
    next = [...current, { ...item, qty: Math.min(item.maxQty, Math.max(1, item.qty)) }];
  }

  return writeTenantCart(tenantSlug, next);
}

export function updateTenantCartQty(
  tenantSlug: string,
  variantId: string,
  qty: number,
): LocalCartItem[] {
  const current = readTenantCart(tenantSlug);
  const next = current
    .map((entry) => {
      if (entry.variantId !== variantId) return entry;
      if (qty <= 0) return null;
      return { ...entry, qty: Math.min(entry.maxQty, Math.max(1, qty)) };
    })
    .filter((entry): entry is LocalCartItem => entry !== null);

  return writeTenantCart(tenantSlug, next);
}

export function removeFromTenantCart(tenantSlug: string, variantId: string): LocalCartItem[] {
  const current = readTenantCart(tenantSlug);
  return writeTenantCart(
    tenantSlug,
    current.filter((entry) => entry.variantId !== variantId),
  );
}

export function clearTenantCart(tenantSlug: string): LocalCartItem[] {
  return writeTenantCart(tenantSlug, []);
}

export function getTenantCartCount(tenantSlug: string): number {
  return readTenantCart(tenantSlug).reduce((sum, item) => sum + item.qty, 0);
}

export function subscribeTenantCart(tenantSlug: string, callback: () => void): () => void {
  if (typeof window === 'undefined') return () => undefined;

  const onCustom = (event: Event) => {
    const detail = (event as CustomEvent<{ tenantSlug?: string }>).detail;
    if (!detail?.tenantSlug || detail.tenantSlug === tenantSlug) {
      callback();
    }
  };

  const onStorage = (event: StorageEvent) => {
    if (event.key === getStorageKey(tenantSlug)) {
      callback();
    }
  };

  window.addEventListener(CART_EVENT, onCustom);
  window.addEventListener('storage', onStorage);

  return () => {
    window.removeEventListener(CART_EVENT, onCustom);
    window.removeEventListener('storage', onStorage);
  };
}
