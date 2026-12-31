import type { ApiErrorEnvelope, ApiSuccessEnvelope } from '@/types/sse';

export interface DashboardRequestOptions {
  tenantId: string;
  accessToken?: string | null;
  actorId?: string | null;
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
}

export class DashboardApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function merchantFetch<T>(
  path: string,
  options: DashboardRequestOptions,
): Promise<T> {
  const headers: Record<string, string> = {
    'X-Tenant-Id': options.tenantId,
  };
  if (options.accessToken) {
    headers.Authorization = `Bearer ${options.accessToken}`;
  }
  if (options.actorId) {
    headers['X-Actor-Id'] = options.actorId;
  }
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(`/api/v1${path}`, {
    method: options.method ?? 'GET',
    credentials: 'include',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    cache: 'no-store',
  });

  const text = await res.text();
  let parsed: unknown = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = null;
  }

  if (!res.ok) {
    const errEnv = parsed as ApiErrorEnvelope | null;
    throw new DashboardApiError(
      res.status,
      errEnv?.error?.code ?? 'REQUEST_FAILED',
      errEnv?.error?.message ?? `Yêu cầu thất bại (HTTP ${res.status})`,
    );
  }

  const okEnv = parsed as ApiSuccessEnvelope<T>;
  return okEnv.data;
}

export interface MerchantOverviewData {
  tenant: {
    id: string;
    slug: string;
    name: string;
    status: string;
    orderPrefix: string;
    themeConfig: Record<string, unknown>;
  };
  plan: {
    code: string;
    name: string;
    status: string;
  };
  kpi: {
    revenueVnd: number;
    totalOrders: number;
    paidOrders: number;
    completedOrders: number;
    pendingOrders: number;
    pendingFulfillmentCount: number;
    productCount: number;
    lowStockCount: number;
    aiTryonConversionPct: number;
  };
  quota: {
    vtonUsed: number;
    maxVtonMonthly: number;
    vtonPct: number;
    llmTokensUsed: number;
    maxLlmTokens: number;
    llmPct: number;
    alertLevel: 'NORMAL' | 'WARN_80' | 'CRITICAL_100';
  };
  funnel: {
    views: number;
    chatStylist: number;
    tryon: number;
    addToCart: number;
    purchases: number;
  };
  weeklySeries: Array<{
    label: string;
    revenueVnd: number;
    orderCount: number;
  }>;
  lowStockItems: Array<{
    variantId: string;
    sku: string;
    productName: string;
    size: string;
    availableQty: number;
    lowStockThreshold: number;
  }>;
  recentOrders: Array<{
    id: string;
    orderCode: string;
    shippingName: string;
    itemSummary: string;
    totalVnd: number;
    status: string;
    createdAt: string;
  }>;
}

export interface MerchantInsightsData {
  clusters: Array<{
    id: string;
    kSelected: number;
    clusterIndex: number;
    labelDynamic: string;
    silhouetteScore: number;
    sampleSize: number;
    memberProductIds: string[];
  }>;
  insights: Array<{
    id: string;
    insightType: string;
    title: string;
    recommendation: string;
    sampleSize: number;
    product?: { id: string; slug: string; name: string } | null;
  }>;
  interestScores: Array<{
    id: string;
    interestScore: number;
    highIntentCount: number;
    purchaseCount: number;
    cvr: number;
    isConversionGap: boolean;
    product: { id: string; slug: string; name: string };
  }>;
  methodology: {
    halfLifeDays: number;
    kRange: [number, number];
    conversionGapThreshold: number;
    minTryonAndCartSamples: number;
  };
}
