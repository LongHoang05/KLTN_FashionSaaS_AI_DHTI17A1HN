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
  setActiveTenant: (tenant: DashboardTenantOption) => void;
  updateShopMeta: (meta: { name?: string; planCode?: string; slug?: string }) => void;
}

const DashboardContext = createContext<DashboardSessionState | null>(null);
const TENANT_STORAGE_KEY = 'kltn_dashboard_active_tenant_id';

export function DashboardProvider({ children }: { children: ReactNode }) {
  const [tenant, setTenant] = useState<DashboardTenantOption>(KNOWN_DEMO_TENANTS[0]!);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [actorId, setActorId] = useState<string | null>(null);
  const [actorEmail, setActorEmail] = useState<string | null>(null);
  const [actorRole, setActorRole] = useState<DashboardSessionState['actorRole']>(null);

  useEffect(() => {
    const savedId = window.localStorage.getItem(TENANT_STORAGE_KEY);
    if (savedId) {
      const matched = KNOWN_DEMO_TENANTS.find((t) => t.id === savedId);
      if (matched) setTenant(matched);
    }

    // Attempt silent JWT recovery from HttpOnly refresh cookie if user logged in at /login.
    let active = true;
    void (async () => {
      try {
        const res = await fetch('/api/v1/auth/refresh', {
          method: 'POST',
          credentials: 'include',
        });
        if (!res.ok || !active) return;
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
          setActorId(json.data.user.id);
          setActorEmail(json.data.user.email);
          setActorRole(json.data.user.role);
          if (json.data.user.tenantId) {
            const matched = KNOWN_DEMO_TENANTS.find((t) => t.id === json.data?.user?.tenantId);
            if (matched) {
              setTenant(matched);
            } else {
              setTenant((prev) => ({
                ...prev,
                id: json.data?.user?.tenantId ?? prev.id,
              }));
            }
          }
        }
      } catch {
        // Silent fallback when not authenticated or API offline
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
    }
  }, []);

  const updateShopMeta = useCallback(
    (meta: { name?: string; planCode?: string; slug?: string }) => {
      setTenant((prev) => ({
        ...prev,
        ...(meta.name ? { name: meta.name } : {}),
        ...(meta.planCode ? { planCode: meta.planCode } : {}),
        ...(meta.slug ? { slug: meta.slug } : {}),
      }));
    },
    [],
  );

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
      setActiveTenant,
      updateShopMeta,
    }),
    [tenant, accessToken, actorId, actorEmail, actorRole, setActiveTenant, updateShopMeta],
  );

  return <DashboardContext.Provider value={value}>{children}</DashboardContext.Provider>;
}

export function useDashboardSession(): DashboardSessionState {
  const ctx = useContext(DashboardContext);
  if (!ctx) {
    throw new Error('useDashboardSession must be used inside DashboardProvider');
  }
  return ctx;
}
