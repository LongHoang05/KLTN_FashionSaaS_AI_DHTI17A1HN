import type { ApiErrorEnvelope, ApiSuccessEnvelope } from '@/types/sse';

export type QuotaAlertLevel = 'OK' | 'WARNING_80' | 'EXHAUSTED_100';
export type RenewalState = 'FREE' | 'ACTIVE' | 'EXPIRING_SOON' | 'EXPIRED';

export interface TenantSubscriptionSummary {
  status: string;
  priceVndMonth: number;
  periodStart: string | null;
  periodEnd: string | null;
  daysRemaining: number | null;
  renewalState: RenewalState;
}

export interface SuperAdminTenantItem {
  id: string;
  slug: string;
  name: string;
  status: 'PROVISIONING' | 'ACTIVE' | 'SUSPENDED' | string;
  orderPrefix: string;
  contactEmail: string | null;
  suspendedReason: string | null;
  createdAt: string;
  planCode: 'FREE' | 'PRO' | string;
  planName: string;
  subscription: TenantSubscriptionSummary;
  usage: {
    vtonUsed: number;
    maxVtonMonthly: number;
    gpuSecondsUsed: number;
    maxGpuSeconds: number;
    llmTokensUsed: number;
    maxLlmTokens: number;
    vtonPct: number;
    llmPct: number;
    alertLevel: QuotaAlertLevel;
  };
}

export interface PlatformOverviewData {
  tenants: {
    total: number;
    active: number;
    suspended: number;
    provisioning: number;
    proCount: number;
    freeCount: number;
  };
  billing: {
    mrrVnd: number;
    arrVnd: number;
    paidActiveTenants: number;
    expiringSoonCount: number;
    expiredCount: number;
  };
  vtonQueue: {
    validating: number;
    queued: number;
    processing: number;
    completed24h: number;
    failed24h: number;
    cacheHitRatePct: number;
  };
  aiResources24h: {
    totalCalls: number;
    totalTokensGenerated: number;
    totalGpuSeconds: number;
    peakVramMb: number;
    errorCount: number;
    errorRatePct: number;
  };
  topTenantsByUsage: SuperAdminTenantItem[];
  recentAuditLogs: Array<{
    id: string;
    tenantId: string | null;
    tenantSlug: string | null;
    actorRole: string;
    action: string;
    entityType: string;
    reason: string | null;
    createdAt: string;
  }>;
}

export interface AiUsageLogItem {
  id: string;
  tenantId: string;
  tenantSlug: string;
  tenantName: string;
  featureType: string;
  modelName: string;
  tokensPrompt: number;
  tokensGenerated: number;
  computeMs: number;
  gpuSeconds: number;
  vramPeakMb: number;
  isCacheHit: boolean;
  quotaCharged: boolean;
  status: string;
  errorCode: string | null;
  createdAt: string;
}

export interface AiUsageLogsResponse {
  items: AiUsageLogItem[];
  summary: {
    totalCalls: number;
    totalTokensGenerated: number;
    totalGpuSeconds: number;
    totalComputeMs: number;
    maxVramPeakMb: number;
  };
  meta: {
    page: number;
    limit: number;
    total: number;
  };
}

export interface AuditLogItem {
  id: string;
  tenantId: string | null;
  tenantSlug: string | null;
  tenantName: string | null;
  actorEmail: string | null;
  actorName: string | null;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string | null;
  reason: string | null;
  createdAt: string;
}

export interface PlatformPlanItem {
  id: string;
  code: string;
  name: string;
  maxProducts: number;
  maxStaff: number;
  maxVtonMonthly: number;
  maxGpuSeconds: number;
  maxLlmTokens: number;
  priceVndMonth: number;
  isActive: boolean;
  tenantCount: number;
  updatedAt: string;
}

export interface VtonJobMonitorItem {
  id: string;
  tenantId: string;
  tenantSlug: string;
  tenantName: string;
  status: string;
  isCacheHit: boolean;
  quotaReserved: boolean;
  quotaRefunded: boolean;
  computeMs: number;
  vramPeakMb: number;
  errorReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TenantThemeConfigData {
  colorPrimary: string;
  colorAccent: string;
  colorSurface: string;
  fontFamily: string;
  heroHeadline: string;
  bannerUrl: string;
  logoUrl: string;
  customCss: string;
  customCssFilename: string;
}

export interface TenantDetailData {
  id: string;
  slug: string;
  name: string;
  status: string;
  orderPrefix: string;
  contactEmail: string | null;
  contactPhone: string | null;
  suspendedReason: string | null;
  createdAt: string;
  vietqrConfigured: boolean;
  bankCode: string | null;
  maskedBankAccount: string | null;
  themeConfig: TenantThemeConfigData;
  plan: {
    code: string;
    name: string;
    maxProducts: number;
    maxStaff: number;
    maxVtonMonthly: number;
    maxGpuSeconds: number;
    maxLlmTokens: number;
  };
  subscription: TenantSubscriptionSummary;
  usage: {
    productCount: number;
    staffCount: number;
    vtonUsed: number;
    gpuSecondsUsed: number;
    llmTokensUsed: number;
  };
  owner: {
    id: string;
    email: string;
    fullName: string;
    phone: string | null;
  } | null;
  recentAuditLogs: Array<{
    id: string;
    action: string;
    actorRole: string;
    reason: string | null;
    createdAt: string;
  }>;
}

export class SuperAdminApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function getStoredAccessToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage.getItem('kltn_access_token');
  } catch {
    return null;
  }
}

async function requestSuperAdmin<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getStoredAccessToken();
  const res = await fetch(path, {
    ...init,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers ?? {}),
    },
  });

  const text = await res.text();
  let parsed: unknown = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = null;
  }

  if (!res.ok) {
    const err = parsed as ApiErrorEnvelope | null;
    throw new SuperAdminApiError(
      res.status,
      err?.error?.code ?? 'REQUEST_FAILED',
      err?.error?.message ?? `Không thể tải dữ liệu (HTTP ${res.status})`,
    );
  }

  return (parsed as ApiSuccessEnvelope<T>).data;
}

export function fetchPlatformOverview(): Promise<PlatformOverviewData> {
  return requestSuperAdmin<PlatformOverviewData>('/api/v1/super-admin/overview', { method: 'GET' });
}

export function fetchSuperAdminTenants(params?: {
  search?: string;
  status?: string;
}): Promise<SuperAdminTenantItem[]> {
  const qs = new URLSearchParams();
  if (params?.search) qs.set('search', params.search);
  if (params?.status) qs.set('status', params.status);
  const query = qs.toString();
  return requestSuperAdmin<SuperAdminTenantItem[]>(
    `/api/v1/super-admin/tenants${query ? `?${query}` : ''}`,
    { method: 'GET' },
  );
}

export function createTenantDirect(payload: {
  shopName: string;
  slug: string;
  fullName: string;
  phone: string;
  email: string;
  password: string;
  planCode: 'FREE' | 'PRO';
}): Promise<{
  tenant: { id: string; slug: string; name: string; status: string; orderPrefix: string; planCode: string };
  owner: { email: string; fullName: string };
}> {
  return requestSuperAdmin('/api/v1/super-admin/tenants', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function patchTenantStatus(
  tenantId: string,
  payload: { status: 'ACTIVE' | 'SUSPENDED'; reason: string },
): Promise<{ id: string; slug: string; status: string; suspendedReason: string | null }> {
  return requestSuperAdmin(`/api/v1/super-admin/tenants/${tenantId}/status`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function patchTenantPlan(
  tenantId: string,
  payload: { planCode: 'FREE' | 'PRO'; reason: string; resetUsage?: boolean },
): Promise<{ tenantId: string; planCode: string; status: string }> {
  return requestSuperAdmin(`/api/v1/super-admin/tenants/${tenantId}/plan`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function fetchAiUsageLogs(params?: {
  featureType?: string;
  status?: string;
  page?: number;
  limit?: number;
}): Promise<AiUsageLogsResponse> {
  const qs = new URLSearchParams();
  if (params?.featureType) qs.set('featureType', params.featureType);
  if (params?.status) qs.set('status', params.status);
  if (params?.page) qs.set('page', String(params.page));
  if (params?.limit) qs.set('limit', String(params.limit));
  const query = qs.toString();
  return requestSuperAdmin<AiUsageLogsResponse>(
    `/api/v1/super-admin/ai-usage-logs${query ? `?${query}` : ''}`,
    { method: 'GET' },
  );
}

export function fetchAuditLogs(limit = 50): Promise<AuditLogItem[]> {
  return requestSuperAdmin<AuditLogItem[]>(`/api/v1/super-admin/audit-logs?limit=${limit}`, {
    method: 'GET',
  });
}

export function fetchPlans(): Promise<PlatformPlanItem[]> {
  return requestSuperAdmin<PlatformPlanItem[]>('/api/v1/super-admin/plans', { method: 'GET' });
}

export function patchPlanConfig(
  planId: string,
  payload: {
    name?: string;
    maxProducts?: number;
    maxStaff?: number;
    maxVtonMonthly?: number;
    maxGpuSeconds?: number;
    maxLlmTokens?: number;
    priceVndMonth?: number;
    reason: string;
  },
): Promise<PlatformPlanItem> {
  return requestSuperAdmin<PlatformPlanItem>(`/api/v1/super-admin/plans/${planId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function fetchVtonJobs(status?: string, limit = 50): Promise<VtonJobMonitorItem[]> {
  const qs = new URLSearchParams({ limit: String(limit) });
  if (status) qs.set('status', status);
  return requestSuperAdmin<VtonJobMonitorItem[]>(
    `/api/v1/super-admin/vton-jobs?${qs.toString()}`,
    { method: 'GET' },
  );
}

export function cancelVtonJobAdmin(
  jobId: string,
  payload: { reason: string },
): Promise<{ id: string; status: string; quotaRefunded: boolean }> {
  return requestSuperAdmin(`/api/v1/super-admin/vton-jobs/${jobId}/cancel`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchTenantDetail(tenantId: string): Promise<TenantDetailData> {
  return requestSuperAdmin<TenantDetailData>(`/api/v1/super-admin/tenants/${tenantId}/detail`, {
    method: 'GET',
  });
}

export function resetTenantOwnerPasswordAdmin(
  tenantId: string,
  payload: { newPassword: string; reason: string },
): Promise<{ tenantSlug: string; ownerEmail: string; ownerName: string }> {
  return requestSuperAdmin(`/api/v1/super-admin/tenants/${tenantId}/reset-owner-password`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function renewTenantSubscriptionAdmin(
  tenantId: string,
  payload: { months: 1 | 3 | 6 | 12; resetUsage?: boolean; reason: string },
): Promise<{
  tenantId: string;
  planCode: string;
  months: number;
  amountVnd: number;
  periodEnd: string;
  status: string;
}> {
  return requestSuperAdmin(`/api/v1/super-admin/tenants/${tenantId}/renew`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function patchTenantThemeAdmin(
  tenantId: string,
  payload: {
    colorPrimary: string;
    colorAccent: string;
    colorSurface: string;
    fontFamily?: 'Be Vietnam Pro' | 'Inter' | 'Space Grotesk';
    heroHeadline?: string;
    bannerUrl?: string;
    logoUrl?: string;
    customCss?: string;
    customCssFilename?: string;
    reason: string;
  },
): Promise<{
  tenantId: string;
  slug: string;
  themeConfig: TenantThemeConfigData;
}> {
  return requestSuperAdmin(`/api/v1/super-admin/tenants/${tenantId}/theme`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export const FALLBACK_PLANS: PlatformPlanItem[] = [
  {
    id: '10000000-0000-0000-0000-000000000001',
    code: 'FREE',
    name: 'Gói Miễn phí (Khởi đầu)',
    maxProducts: 50,
    maxStaff: 2,
    maxVtonMonthly: 20,
    maxGpuSeconds: 1200,
    maxLlmTokens: 100000,
    priceVndMonth: 0,
    isActive: true,
    tenantCount: 1,
    updatedAt: '2026-12-26T00:00:00.000Z',
  },
  {
    id: '10000000-0000-0000-0000-000000000002',
    code: 'PRO',
    name: 'Gói Chuyên nghiệp (Pro)',
    maxProducts: 500,
    maxStaff: 10,
    maxVtonMonthly: 200,
    maxGpuSeconds: 12000,
    maxLlmTokens: 1000000,
    priceVndMonth: 299000,
    isActive: true,
    tenantCount: 1,
    updatedAt: '2026-12-26T00:00:00.000Z',
  },
];

export const FALLBACK_VTON_JOBS: VtonJobMonitorItem[] = [
  {
    id: 'vton-demo-01',
    tenantId: 'aaaaaaaa-0000-0000-0000-000000000001',
    tenantSlug: 'urban-basic',
    tenantName: 'Urban Basic',
    status: 'QUEUED',
    isCacheHit: false,
    quotaReserved: true,
    quotaRefunded: false,
    computeMs: 0,
    vramPeakMb: 0,
    errorReason: null,
    createdAt: '2026-12-27T13:10:00.000Z',
    updatedAt: '2026-12-27T13:10:00.000Z',
  },
  {
    id: 'vton-demo-02',
    tenantId: 'aaaaaaaa-0000-0000-0000-000000000001',
    tenantSlug: 'urban-basic',
    tenantName: 'Urban Basic',
    status: 'COMPLETED',
    isCacheHit: false,
    quotaReserved: true,
    quotaRefunded: false,
    computeMs: 14820,
    vramPeakMb: 6340,
    errorReason: null,
    createdAt: '2026-12-27T12:42:11.000Z',
    updatedAt: '2026-12-27T12:42:26.000Z',
  },
];

// Seed-aligned fallback preview state used ONLY when API/PostgreSQL is offline or unauthenticated
export const FALLBACK_TENANTS: SuperAdminTenantItem[] = [
  {
    id: 'aaaaaaaa-0000-0000-0000-000000000001',
    slug: 'urban-basic',
    name: 'Urban Basic',
    status: 'ACTIVE',
    orderPrefix: 'UB',
    contactEmail: 'admin@urban-basic.local',
    suspendedReason: null,
    createdAt: '2026-12-01T08:00:00.000Z',
    planCode: 'PRO',
    planName: 'Gói Chuyên nghiệp (PRO)',
    subscription: {
      status: 'SUB_ACTIVE',
      priceVndMonth: 299000,
      periodStart: '2026-12-01T08:00:00.000Z',
      periodEnd: '2027-01-20T08:00:00.000Z',
      daysRemaining: 24,
      renewalState: 'ACTIVE',
    },
    usage: {
      vtonUsed: 164,
      maxVtonMonthly: 200,
      gpuSecondsUsed: 3820,
      maxGpuSeconds: 12000,
      llmTokensUsed: 420500,
      maxLlmTokens: 2000000,
      vtonPct: 82,
      llmPct: 21,
      alertLevel: 'WARNING_80',
    },
  },
  {
    id: 'bbbbbbbb-0000-0000-0000-000000000002',
    slug: 'street-vibe',
    name: 'Street Vibe',
    status: 'ACTIVE',
    orderPrefix: 'SV',
    contactEmail: 'admin@street-vibe.local',
    suspendedReason: null,
    createdAt: '2026-12-04T09:30:00.000Z',
    planCode: 'FREE',
    planName: 'Gói Miễn phí (Khởi đầu)',
    subscription: {
      status: 'FREE',
      priceVndMonth: 0,
      periodStart: '2026-12-04T09:30:00.000Z',
      periodEnd: '2027-01-03T09:30:00.000Z',
      daysRemaining: 7,
      renewalState: 'FREE',
    },
    usage: {
      vtonUsed: 12,
      maxVtonMonthly: 20,
      gpuSecondsUsed: 290,
      maxGpuSeconds: 1200,
      llmTokensUsed: 34200,
      maxLlmTokens: 100000,
      vtonPct: 60,
      llmPct: 34,
      alertLevel: 'OK',
    },
  },
];

export const FALLBACK_OVERVIEW: PlatformOverviewData = {
  tenants: {
    total: 2,
    active: 2,
    suspended: 0,
    provisioning: 0,
    proCount: 1,
    freeCount: 1,
  },
  billing: {
    mrrVnd: 299000,
    arrVnd: 3588000,
    paidActiveTenants: 1,
    expiringSoonCount: 0,
    expiredCount: 0,
  },
  vtonQueue: {
    validating: 0,
    queued: 1,
    processing: 1,
    completed24h: 34,
    failed24h: 1,
    cacheHitRatePct: 29,
  },
  aiResources24h: {
    totalCalls: 148,
    totalTokensGenerated: 68420,
    totalGpuSeconds: 412.6,
    peakVramMb: 6340,
    errorCount: 2,
    errorRatePct: 1.4,
  },
  topTenantsByUsage: FALLBACK_TENANTS,
  recentAuditLogs: [
    {
      id: 'audit-01',
      tenantId: 'aaaaaaaa-0000-0000-0000-000000000001',
      tenantSlug: 'urban-basic',
      actorRole: 'SUPER_ADMIN',
      action: 'TENANT_PLAN_UPDATED',
      entityType: 'subscriptions',
      reason: 'Kích hoạt gói PRO cho cửa hàng Urban Basic',
      createdAt: '2026-12-26T10:15:00.000Z',
    },
    {
      id: 'audit-02',
      tenantId: 'bbbbbbbb-0000-0000-0000-000000000002',
      tenantSlug: 'street-vibe',
      actorRole: 'TENANT_ADMIN',
      action: 'TENANT_CREATED',
      entityType: 'tenants',
      reason: 'Khởi tạo cửa hàng mới gói FREE',
      createdAt: '2026-12-25T14:20:00.000Z',
    },
  ],
};

export const FALLBACK_AI_LOGS: AiUsageLogsResponse = {
  items: [
    {
      id: 'log-01',
      tenantId: 'aaaaaaaa-0000-0000-0000-000000000001',
      tenantSlug: 'urban-basic',
      tenantName: 'Urban Basic',
      featureType: 'VTON',
      modelName: 'fashn-vton-v1.5',
      tokensPrompt: 0,
      tokensGenerated: 0,
      computeMs: 14820,
      gpuSeconds: 14.82,
      vramPeakMb: 6340,
      isCacheHit: false,
      quotaCharged: true,
      status: 'SUCCESS',
      errorCode: null,
      createdAt: '2026-12-27T09:42:11.000Z',
    },
    {
      id: 'log-02',
      tenantId: 'aaaaaaaa-0000-0000-0000-000000000001',
      tenantSlug: 'urban-basic',
      tenantName: 'Urban Basic',
      featureType: 'VTON',
      modelName: 'fashn-vton-v1.5',
      tokensPrompt: 0,
      tokensGenerated: 0,
      computeMs: 42,
      gpuSeconds: 0,
      vramPeakMb: 0,
      isCacheHit: true,
      quotaCharged: false,
      status: 'CACHE_HIT',
      errorCode: null,
      createdAt: '2026-12-27T09:38:05.000Z',
    },
    {
      id: 'log-03',
      tenantId: 'aaaaaaaa-0000-0000-0000-000000000001',
      tenantSlug: 'urban-basic',
      tenantName: 'Urban Basic',
      featureType: 'STYLIST',
      modelName: 'qwen2.5:7b-q4_k_m',
      tokensPrompt: 812,
      tokensGenerated: 318,
      computeMs: 2840,
      gpuSeconds: 2.84,
      vramPeakMb: 5120,
      isCacheHit: false,
      quotaCharged: true,
      status: 'SUCCESS',
      errorCode: null,
      createdAt: '2026-12-27T09:25:40.000Z',
    },
    {
      id: 'log-04',
      tenantId: 'bbbbbbbb-0000-0000-0000-000000000002',
      tenantSlug: 'street-vibe',
      tenantName: 'Street Vibe',
      featureType: 'EMBED',
      modelName: 'Marqo/marqo-fashionCLIP',
      tokensPrompt: 0,
      tokensGenerated: 0,
      computeMs: 185,
      gpuSeconds: 0.19,
      vramPeakMb: 1420,
      isCacheHit: false,
      quotaCharged: false,
      status: 'SUCCESS',
      errorCode: null,
      createdAt: '2026-12-27T09:12:19.000Z',
    },
  ],
  summary: {
    totalCalls: 4,
    totalTokensGenerated: 318,
    totalGpuSeconds: 17.85,
    totalComputeMs: 17887,
    maxVramPeakMb: 6340,
  },
  meta: { page: 1, limit: 25, total: 4 },
};

export const FALLBACK_AUDIT_LOGS: AuditLogItem[] = [
  {
    id: 'audit-01',
    tenantId: 'aaaaaaaa-0000-0000-0000-000000000001',
    tenantSlug: 'urban-basic',
    tenantName: 'Urban Basic',
    actorEmail: 'superadmin@platform.local',
    actorName: 'Quản trị nền tảng',
    actorRole: 'SUPER_ADMIN',
    action: 'TENANT_PLAN_UPDATED',
    entityType: 'subscriptions',
    entityId: 'sub-ub-001',
    reason: 'Kích hoạt gói PRO theo yêu cầu chủ cửa hàng',
    createdAt: '2026-12-26T10:15:00.000Z',
  },
  {
    id: 'audit-02',
    tenantId: 'bbbbbbbb-0000-0000-0000-000000000002',
    tenantSlug: 'street-vibe',
    tenantName: 'Street Vibe',
    actorEmail: 'admin@street-vibe.local',
    actorName: 'Chủ shop Street Vibe',
    actorRole: 'TENANT_ADMIN',
    action: 'TENANT_CREATED',
    entityType: 'tenants',
    entityId: 'bbbbbbbb-0000-0000-0000-000000000002',
    reason: 'Khởi tạo cửa hàng mới gói FREE',
    createdAt: '2026-12-25T14:20:00.000Z',
  },
];
