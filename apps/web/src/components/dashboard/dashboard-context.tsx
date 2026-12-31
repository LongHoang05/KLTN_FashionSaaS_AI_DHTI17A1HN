'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { Skeleton } from '@/components/ui';

export interface DashboardTenantOption {
  id: string;
  slug: string;
  name: string;
  planCode: string;
}

export const KNOWN_DEMO_TENANTS: DashboardTenantOption[] = [
  {
    id: 'aaaaaaaa-0000-0000-0000-000000000001',
    slug: 'urban-basic',
    name: 'Urban Basic',
    planCode: 'PRO',
  },
  {
    id: 'bbbbbbbb-0000-0000-0000-000000000002',
    slug: 'street-vibe',
    name: 'Street Vibe',
    planCode: 'FREE',
  },
];

export interface DashboardSessionState {
  tenantId: string;
  tenantSlug: string;
  tenantName: string;
  planCode: string;
  accessToken: string | null;
  actorId: string | null;
  actorEmail: string | null;
  actorRole: 'SUPER_ADMIN' | 'TENANT_ADMIN' | 'STAFF' | 'CUSTOMER' | null;
  isAuthenticated: boolean;
  canSwitchDemoTenant: boolean;
  setActiveTenant: (tenant: DashboardTenantOption) => void;
  updateShopMeta: (meta: { name?: string; planCode?: string; slug?: string }) => void;
  logout: () => Promise<void>;
}

const DashboardContext = createContext<DashboardSessionState | null>(null);
const TENANT_STORAGE_KEY = 'kltn_dashboard_active_tenant_id';
const TENANT_SLUG_STORAGE_KEY = 'kltn_dashboard_active_tenant_slug';
const ACCESS_TOKEN_SESSION_KEY = 'kltn_access_token';

interface DecodedJwtPayload {
  sub?: string;
  email?: string;
  role?: DashboardSessionState['actorRole'];
  tenantId?: string | null;
  isSuperAdmin?: boolean;
  exp?: number;
}

function decodeJwtPayload(token: string): DecodedJwtPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3 || !parts[1]) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const pad = (4 - (base64.length % 4)) % 4;
    const binary = window.atob(base64 + '='.repeat(pad));
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    const json = new TextDecoder().decode(bytes);
    return JSON.parse(json) as DecodedJwtPayload;
  } catch {
    return null;
  }
}

export function DashboardProvider({ children }: { children: ReactNode }) {
  const [sessionReady, setSessionReady] = useState(false);
  const [tenant, setTenant] = useState<DashboardTenantOption>(KNOWN_DEMO_TENANTS[0]!);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [actorId, setActorId] = useState<string | null>(null);
  const [actorEmail, setActorEmail] = useState<string | null>(null);
  const [actorRole, setActorRole] = useState<DashboardSessionState['actorRole']>(null);

  useEffect(() => {
    let active = true;

    const hydrateTenantMetaFromApi = async (tid: string, token: string | null) => {
      try {
        const headers: Record<string, string> = { 'X-Tenant-Id': tid };
        if (token) headers.Authorization = `Bearer ${token}`;
        const res = await fetch('/api/v1/merchant/dashboard/overview', {
          headers,
          credentials: 'include',
          cache: 'no-store',
        });
        if (!res.ok || !active) return;
        const json = (await res.json()) as {
          success?: boolean;
          data?: {
            tenant?: { id: string; slug: string; name: string };
            plan?: { code: string };
          };
        };
        if (json.success && json.data?.tenant && active) {
          const resolved: DashboardTenantOption = {
            id: json.data.tenant.id,
            slug: json.data.tenant.slug,
            name: json.data.tenant.name,
            planCode: json.data.plan?.code ?? 'FREE',
          };
          setTenant(resolved);
          window.localStorage.setItem(TENANT_STORAGE_KEY, resolved.id);
          window.localStorage.setItem(TENANT_SLUG_STORAGE_KEY, resolved.slug);
        }
      } catch {
        // Ignore network errors; child views handle error states cleanly
      }
    };

    void (async () => {
      try {
        // 1. Prioritize live JWT stored by /login in sessionStorage (contains exact tenantId & role)
        const storedToken = window.sessionStorage.getItem(ACCESS_TOKEN_SESSION_KEY);
        if (storedToken) {
          const payload = decodeJwtPayload(storedToken);
          const nowSec = Math.floor(Date.now() / 1000);
          if (payload?.sub && typeof payload.exp === 'number' && payload.exp > nowSec + 10) {
            if (!active) return;
            setAccessToken(storedToken);
            setActorId(payload.sub);
            setActorEmail(payload.email ?? null);
            setActorRole(payload.role ?? null);

            if (payload.tenantId) {
              const known = KNOWN_DEMO_TENANTS.find((t) => t.id === payload.tenantId);
              if (known) {
                setTenant(known);
                window.localStorage.setItem(TENANT_STORAGE_KEY, known.id);
                window.localStorage.setItem(TENANT_SLUG_STORAGE_KEY, known.slug);
              } else {
                const savedSlug = window.localStorage.getItem(TENANT_SLUG_STORAGE_KEY) ?? '';
                setTenant({
                  id: payload.tenantId,
                  slug: savedSlug || 'cua-hang',
                  name: 'Đang tải cửa hàng...',
                  planCode: 'FREE',
                });
                window.localStorage.setItem(TENANT_STORAGE_KEY, payload.tenantId);
                void hydrateTenantMetaFromApi(payload.tenantId, storedToken);
              }
              setSessionReady(true);
              return;
            }
          }
        }

        // 2. Fallback: recover JWT from HttpOnly refresh cookie, forwarding saved X-Tenant-Slug if present
        const savedId = window.localStorage.getItem(TENANT_STORAGE_KEY);
        const savedSlug = window.localStorage.getItem(TENANT_SLUG_STORAGE_KEY);
        const refreshHeaders: Record<string, string> = {};
        if (savedSlug) {
          refreshHeaders['X-Tenant-Slug'] = savedSlug;
        } else if (savedId) {
          const knownById = KNOWN_DEMO_TENANTS.find((t) => t.id === savedId);
          if (knownById) refreshHeaders['X-Tenant-Slug'] = knownById.slug;
        }

        const res = await fetch('/api/v1/auth/refresh', {
          method: 'POST',
          credentials: 'include',
          headers: refreshHeaders,
        });
        if (res.ok && active) {
          const json = (await res.json()) as {
            success?: boolean;
            data?: {
              accessToken?: string;
              user?: {
                id: string;
                email: string;
                role: DashboardSessionState['actorRole'];
                tenantId: string | null;
              };
            };
          };
          if (json.success && json.data?.accessToken && json.data.user && active) {
            setAccessToken(json.data.accessToken);
            window.sessionStorage.setItem(ACCESS_TOKEN_SESSION_KEY, json.data.accessToken);
            setActorId(json.data.user.id);
            setActorEmail(json.data.user.email);
            setActorRole(json.data.user.role);
            if (json.data.user.tenantId) {
              const matched = KNOWN_DEMO_TENANTS.find((t) => t.id === json.data?.user?.tenantId);
              if (matched) {
                setTenant(matched);
              } else {
                setTenant({
                  id: json.data.user.tenantId,
                  slug: savedSlug || 'cua-hang',
                  name: 'Đang tải cửa hàng...',
                  planCode: 'FREE',
                });
                void hydrateTenantMetaFromApi(json.data.user.tenantId, json.data.accessToken);
              }
              setSessionReady(true);
              return;
            }
          }
        }

        // 3. Unauthenticated / Super Admin demo fallback
        if (savedId && active) {
          const matched = KNOWN_DEMO_TENANTS.find((t) => t.id === savedId);
          if (matched) setTenant(matched);
        }
      } catch {
        // Silent fallback when API offline
      } finally {
        if (active) setSessionReady(true);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const setActiveTenant = useCallback((next: DashboardTenantOption) => {
    setTenant(next);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(TENANT_STORAGE_KEY, next.id);
      window.localStorage.setItem(TENANT_SLUG_STORAGE_KEY, next.slug);
    }
  }, []);

  const updateShopMeta = useCallback(
    (meta: { name?: string; planCode?: string; slug?: string }) => {
      setTenant((prev) => {
        const next = {
          ...prev,
          ...(meta.name ? { name: meta.name } : {}),
          ...(meta.planCode ? { planCode: meta.planCode } : {}),
          ...(meta.slug ? { slug: meta.slug } : {}),
        };
        if (typeof window !== 'undefined' && next.slug) {
          window.localStorage.setItem(TENANT_SLUG_STORAGE_KEY, next.slug);
        }
        return next;
      });
    },
    [],
  );

  const logout = useCallback(async () => {
    try {
      await fetch('/api/v1/auth/logout', { method: 'POST', credentials: 'include' });
    } catch {
      // Ignore network errors during logout
    }
    try {
      window.sessionStorage.removeItem(ACCESS_TOKEN_SESSION_KEY);
      window.localStorage.removeItem(TENANT_STORAGE_KEY);
      window.localStorage.removeItem(TENANT_SLUG_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    setAccessToken(null);
    setActorId(null);
    setActorEmail(null);
    setActorRole(null);
    window.location.href = '/login';
  }, []);

  const canSwitchDemoTenant =
    !accessToken || actorRole === 'SUPER_ADMIN';

  const value = useMemo<DashboardSessionState>(
    () => ({
      tenantId: tenant.id,
      tenantSlug: tenant.slug,
      tenantName: tenant.name,
      planCode: tenant.planCode,
      accessToken,
      actorId,
      actorEmail,
      actorRole,
      isAuthenticated: Boolean(accessToken),
      canSwitchDemoTenant,
      setActiveTenant,
      updateShopMeta,
      logout,
    }),
    [
      tenant,
      accessToken,
      actorId,
      actorEmail,
      actorRole,
      canSwitchDemoTenant,
      setActiveTenant,
      updateShopMeta,
      logout,
    ],
  );

  if (!sessionReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface p-8">
        <div className="w-full max-w-md space-y-3">
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="h-24 w-full" />
        </div>
      </div>
    );
  }

  return <DashboardContext.Provider value={value}>{children}</DashboardContext.Provider>;
}

export function useDashboardSession(): DashboardSessionState {
  const ctx = useContext(DashboardContext);
  if (!ctx) {
    throw new Error('useDashboardSession must be used inside DashboardProvider');
  }
  return ctx;
}
