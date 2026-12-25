// =============================================================================
// DOC-10 v1.0 | sse-events.d.ts
// Dùng chung giữa apps/api (NestJS) và apps/web (Next.js) — Strict TypeScript
// =============================================================================

export interface ApiSuccessEnvelope<T> {
  success: true;
  data: T;
  meta?: { page: number; limit: number; total: number; tenantId: string };
  correlationId: string;
}

export interface ApiErrorEnvelope {
  success: false;
  error: {
    code:
      | 'VALIDATION_ERROR'
      | 'UNAUTHORIZED'
      | 'SEPAY_SIGNATURE_INVALID'
      | 'INTERNAL_KEY_INVALID'
      | 'FORBIDDEN'
      | 'TENANT_SUSPENDED'
      | 'NOT_FOUND'
      | 'SLUG_CONFLICT'
      | 'OUT_OF_STOCK'
      | 'COUPON_EXHAUSTED'
      | 'INVALID_ORDER_TRANSITION'
      | 'EXCHANGE_WINDOW_EXPIRED'
      | 'JOB_NOT_CANCELLABLE'
      | 'MEDIA_TOO_LARGE'
      | 'MEDIA_BLUR_OR_POSE_INVALID'
      | 'PDF_SCAN_UNSUPPORTED'
      | 'RATE_LIMITED'
      | 'GUEST_RATE_LIMITED'
      | 'QUOTA_EXHAUSTED'
      | 'AI_SERVICE_FALLBACK'
      | 'REDIS_UNAVAILABLE';
    message: string;
    details?: Record<string, unknown>;
  };
  correlationId: string;
  timestamp: string;
}

// ---------- SSE Stream 1: GET /api/v1/payments/{orderId}/events ----------
export type PaymentSseEvent =
  | { event: 'qr_status'; data: { orderId: string; status: 'PENDING'; paymentRef: string; totalVnd: number; expiresAt: string } }
  | { event: 'paid'; data: { orderId: string; status: 'PAID'; sepayTxId: string; paidAt: string } }
  | { event: 'partial_mismatch'; data: { orderId: string; status: 'PARTIAL_MISMATCH'; receivedVnd: number; expectedVnd: number } }
  | { event: 'expired'; data: { orderId: string; status: 'CANCELLED'; reason: 'TTL_15M_EXPIRED' } }
  | { event: 'ping'; data: { ts: number } };

// ---------- SSE Stream 2: POST /api/v1/stylist/chat (fetch ReadableStream) ----------
export interface StylistProductCard {
  productId: string;
  slug: string;
  name: string;
  priceVnd: number;
  thumbnailUrl: string;
  availableQty: number;
  arReady: boolean;
  recommendedSize?: string;
}

export type StylistSseEvent =
  | { event: 'context'; data: { sessionId: string; contextEventCount: number; modelName: string } }
  | { event: 'tool_call'; data: { name: 'search_products' | 'check_stock_and_variant' | 'recommend_size' | 'search_coupons' | 'track_order'; args: Record<string, unknown>; ok: boolean } }
  | { event: 'token'; data: { delta: string } }
  | { event: 'product_cards'; data: { items: StylistProductCard[] } }
  | { event: 'citation'; data: { documentName: string; pageNumber: number; excerpt: string } }
  | { event: 'fallback'; data: { reason: 'OLLAMA_TIMEOUT' | 'VRAM_BUSY'; items: StylistProductCard[]; message: string } }
  | { event: 'done'; data: { messageId: string; tokensGenerated: number; computeMs: number; groundednessOk: boolean; quotaCharged: boolean; disclaimer: string } }
  | { event: 'error'; data: { code: string; message: string; quotaCharged: false } };

// ---------- SSE Stream 3: GET /api/v1/tryon/vton/{jobId}/events ----------
export type VtonSseEvent =
  | { event: 'validating'; data: { jobId: string; step: 'MEDIA_CHECK' } }
  | { event: 'cache_hit'; data: { jobId: string; resultUrl: string; aiLabel: string; expiresAt: string; gpuSeconds: 0; quotaCharged: false } }
  | { event: 'queued'; data: { jobId: string; queuePosition: number; estimatedSec: number; quotaReserved: true } }
  | { event: 'processing'; data: { jobId: string; progressPct: number; engine: 'fashn-vton-v1.5' } }
  | { event: 'completed'; data: { jobId: string; resultUrl: string; aiLabel: string; computeMs: number; vramPeakMb: number; expiresAt: string; quotaCharged: true } }
  | { event: 'failed'; data: { jobId: string; status: 'FAILED' | 'TIMEOUT' | 'REJECTED'; reason: string; quotaRefunded: true; fallbackToAr: true } }
  | { event: 'cancelled'; data: { jobId: string; quotaRefunded: true } }
  | { event: 'ping'; data: { ts: number } };
