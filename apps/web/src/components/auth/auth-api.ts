import type { ApiErrorEnvelope, ApiSuccessEnvelope } from '@/types/sse';

export type ThemePresetKey = 'minimal_navy' | 'street_red' | 'earth_beige';

export interface CheckSlugData {
  slug: string;
  available: boolean;
  reason?: string;
  suggestions: string[];
}

export interface AuthUserData {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: 'SUPER_ADMIN' | 'TENANT_ADMIN' | 'STAFF' | 'CUSTOMER';
  tenantId: string | null;
  isSuperAdmin: boolean;
}

export interface AuthSuccessData {
  accessToken: string;
  expiresIn: number;
  user: AuthUserData;
}

export interface RegisterShopSuccessData {
  tenant: {
    id: string;
    slug: string;
    name: string;
    status: string;
    orderPrefix: string;
  };
  pendingApproval: boolean;
  owner: {
    id: string;
    email: string;
    fullName: string;
  };
}

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: Record<string, unknown>;

  constructor(status: number, code: string, message: string, details?: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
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
    const errEnv = parsed as ApiErrorEnvelope | null;
    throw new ApiClientError(
      res.status,
      errEnv?.error?.code ?? 'REQUEST_FAILED',
      errEnv?.error?.message ?? `Yêu cầu thất bại (HTTP ${res.status})`,
      errEnv?.error?.details,
    );
  }

  const okEnv = parsed as ApiSuccessEnvelope<T>;
  return okEnv.data;
}

export function checkTenantSlug(slug: string): Promise<CheckSlugData> {
  return requestJson<CheckSlugData>(`/api/v1/tenants/check-slug?slug=${encodeURIComponent(slug)}`, {
    method: 'GET',
  });
}

export function registerShop(payload: {
  shopName: string;
  slug: string;
  fullName: string;
  phone: string;
  email: string;
  password: string;
  themePreset: ThemePresetKey;
}): Promise<RegisterShopSuccessData> {
  return requestJson<RegisterShopSuccessData>('/api/v1/tenants/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function loginAccount(
  tenantSlug: string,
  payload: { email: string; password: string },
): Promise<AuthSuccessData> {
  return requestJson<AuthSuccessData>('/api/v1/auth/login', {
    method: 'POST',
    headers: tenantSlug ? { 'X-Tenant-Slug': tenantSlug } : undefined,
    body: JSON.stringify(payload),
  });
}

export function registerCustomer(
  tenantSlug: string,
  payload: { fullName: string; email: string; phone: string; password: string },
): Promise<AuthSuccessData> {
  return requestJson<AuthSuccessData>('/api/v1/auth/register', {
    method: 'POST',
    headers: { 'X-Tenant-Slug': tenantSlug },
    body: JSON.stringify(payload),
  });
}
