export interface CreatedOrderState {
  orderId: string;
  orderCode: string;
  status: 'PENDING' | 'PAID' | 'PARTIAL_MISMATCH' | 'CANCELLED';
  paymentRef: string;
  totalVnd: number;
  expiresAt: string;
  vietqrSvgUrl: string | null;
  bankCode?: string;
  bankAccountNo?: string;
  bankAccountName?: string;
}

export interface CouponApiResponse {
  success?: boolean;
  data?: {
    code?: string;
    discountVnd?: number;
    description?: string;
  };
  error?: { message?: string };
}

export interface CreateOrderApiResponse {
  success?: boolean;
  data?: {
    id?: string;
    orderId?: string;
    orderCode?: string;
    paymentRef?: string;
    totalVnd?: number;
    expiresAt?: string;
    vietqrSvgUrl?: string;
    bankCode?: string;
    bankAccountNo?: string;
    bankAccountName?: string;
  };
  error?: { code?: string; message?: string };
}

export function formatCountdown(msRemaining: number): string {
  const clamped = Math.max(0, Math.floor(msRemaining / 1000));
  const mm = String(Math.floor(clamped / 60)).padStart(2, '0');
  const ss = String(clamped % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}
