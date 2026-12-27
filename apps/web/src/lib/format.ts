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

export function isProductArReady(isTryonReady: boolean, garmentCategory: string): boolean {
  return isTryonReady && garmentCategory === 'TOP';
}
