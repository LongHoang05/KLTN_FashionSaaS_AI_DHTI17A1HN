export type OrderStatusValue =
  | 'PENDING'
  | 'PAID'
  | 'PARTIAL_MISMATCH'
  | 'PACKING'
  | 'SHIPPING'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'EXCHANGE_REQUESTED';

export interface OrderItemRecord {
  id: string;
  variantId: string;
  productName: string;
  sku: string;
  colorName: string;
  size: string;
  unitPriceVnd: number;
  qty: number;
  lineTotalVnd: number;
}

export interface OrderRecord {
  orderId: string;
  orderCode: string;
  status: OrderStatusValue;
  paymentRef: string;
  subtotalVnd: number;
  discountVnd: number;
  totalVnd: number;
  shippingName: string;
  shippingPhone: string;
  shippingAddress: string;
  expiresAt: string;
  paidAt: string | null;
  completedAt: string | null;
  createdAt: string;
  items: OrderItemRecord[];
}

export interface OrdersApiResponse {
  success?: boolean;
  data?: OrderRecord[];
  error?: { message?: string };
}

export type FilterTab = 'ALL' | 'PENDING' | 'PAID' | 'SHIPPING' | 'COMPLETED';

export const PROGRESS_STEPS: Array<{ status: OrderStatusValue; label: string }> = [
  { status: 'PENDING', label: 'PENDING' },
  { status: 'PAID', label: 'PAID' },
  { status: 'PACKING', label: 'PACKING' },
  { status: 'SHIPPING', label: 'SHIPPING' },
  { status: 'COMPLETED', label: 'COMPLETED' },
];

export function getProgressIndex(status: OrderStatusValue): number {
  const idx = PROGRESS_STEPS.findIndex((s) => s.status === status);
  if (idx >= 0) return idx;
  if (status === 'EXCHANGE_REQUESTED') return 4;
  return -1;
}

export function formatDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function formatCountdown(msRemaining: number): string {
  const clamped = Math.max(0, Math.floor(msRemaining / 1000));
  const mm = String(Math.floor(clamped / 60)).padStart(2, '0');
  const ss = String(clamped % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function getRemainingExchangeDays(completedAt: string | null, windowDays: number): number {
  if (!completedAt) return windowDays;
  const elapsedMs = Date.now() - new Date(completedAt).getTime();
  const elapsedDays = Math.floor(elapsedMs / (24 * 60 * 60 * 1000));
  return Math.max(0, windowDays - elapsedDays);
}

export function getStatusBadgeClass(status: OrderStatusValue): string {
  if (status === 'PAID' || status === 'COMPLETED') {
    return 'border-success text-success bg-surface-subtle';
  }
  if (status === 'PENDING') {
    return 'border-warning text-warning bg-surface-subtle';
  }
  if (status === 'CANCELLED' || status === 'PARTIAL_MISMATCH') {
    return 'border-danger text-danger bg-surface-subtle';
  }
  return 'border-accent text-accent bg-surface-subtle';
}
