import type { ConsentActionValue, ConsentTypeValue } from './storefront-types';

export interface StoredConsentRecord {
  action: ConsentActionValue;
  policyVersion: string;
  updatedAt: string;
}

type TenantConsentMap = Partial<Record<ConsentTypeValue, StoredConsentRecord>>;

const SESSION_KEY = 'kltn_anon_session_id';

function consentStorageKey(tenantSlug: string): string {
  return `kltn_consent_${tenantSlug}`;
}

export function getOrCreateAnonSessionId(): string {
  if (typeof window === 'undefined') return 'sess_ssr';
  const existing = window.localStorage.getItem(SESSION_KEY);
  if (existing) return existing;
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : Math.random().toString(36).slice(2, 18);
  const created = `sess_${randomPart}`;
  window.localStorage.setItem(SESSION_KEY, created);
  return created;
}

export function readConsentRecord(
  tenantSlug: string,
  consentType: ConsentTypeValue,
): StoredConsentRecord | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(consentStorageKey(tenantSlug));
    if (!raw) return null;
    const map = JSON.parse(raw) as TenantConsentMap;
    return map[consentType] ?? null;
  } catch {
    return null;
  }
}

export function saveConsentRecord(
  tenantSlug: string,
  consentType: ConsentTypeValue,
  action: ConsentActionValue,
  policyVersion = 'v1.0',
): StoredConsentRecord {
  const record: StoredConsentRecord = {
    action,
    policyVersion,
    updatedAt: new Date().toISOString(),
  };

  if (typeof window !== 'undefined') {
    let current: TenantConsentMap = {};
    try {
      const raw = window.localStorage.getItem(consentStorageKey(tenantSlug));
      if (raw) current = JSON.parse(raw) as TenantConsentMap;
    } catch {
      current = {};
    }
    current[consentType] = record;
    window.localStorage.setItem(consentStorageKey(tenantSlug), JSON.stringify(current));
  }

  return record;
}

export async function persistConsentToApi(
  tenantSlug: string,
  consentType: ConsentTypeValue,
  action: ConsentActionValue,
  policyVersion = 'v1.0',
): Promise<boolean> {
  const sessionId = getOrCreateAnonSessionId();
  saveConsentRecord(tenantSlug, consentType, action, policyVersion);

  const apiBase =
    process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, '') ?? 'http://localhost:4000/api/v1';

  try {
    const response = await fetch(`${apiBase}/consents`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Tenant-Slug': tenantSlug,
        'X-Session-Id': sessionId,
      },
      body: JSON.stringify({
        sessionId,
        consentType,
        policyVersion,
        action,
      }),
    });
    return response.ok;
  } catch {
    return false;
  }
}
