export type ThemePresetKey = 'minimal_navy' | 'street_red' | 'earth_beige';

export interface TenantThemeConfig {
  color_primary: string;
  color_accent: string;
  color_surface: string;
  font_family: string;
  home_sections: string[];
}

export const SLUG_REGEX = /^[a-z0-9](?:[a-z0-9-]{1,61}[a-z0-9])$/;

export const RESERVED_TENANT_SLUGS = new Set([
  'admin',
  'api',
  'www',
  'app',
  'auth',
  'login',
  'register',
  'register-shop',
  'dashboard',
  'super-admin',
  'static',
  'cdn',
  'mail',
  'localhost',
  'health',
  'webhooks',
  'internal',
  's',
]);

export const THEME_PRESETS: Record<ThemePresetKey, TenantThemeConfig> = {
  minimal_navy: {
    color_primary: '#1B365D',
    color_accent: '#0F766E',
    color_surface: '#FFFFFF',
    font_family: 'Inter',
    home_sections: ['hero', 'new', 'paired', 'policy'],
  },
  street_red: {
    color_primary: '#18181B',
    color_accent: '#B91C1C',
    color_surface: '#111827',
    font_family: 'Space Grotesk',
    home_sections: ['hero', 'drop', 'bestseller'],
  },
  earth_beige: {
    color_primary: '#78350F',
    color_accent: '#0F766E',
    color_surface: '#FAF8F5',
    font_family: 'Be Vietnam Pro',
    home_sections: ['hero', 'new', 'paired', 'policy'],
  },
};

export function buildSlugSuggestions(baseSlug: string): string[] {
  const trimmed = baseSlug.slice(0, 56).replace(/-+$/g, '');
  return [`${trimmed}-shop`, `${trimmed}-vn`, `${trimmed}-2026`];
}

export function deriveOrderPrefix(slug: string, attempt = 0): string {
  const letters = slug
    .split('-')
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
    .replace(/[^A-Z]/g, '');

  const base = (letters.length >= 2 ? letters : slug.replace(/[^a-z0-9]/gi, '').toUpperCase())
    .slice(0, 3)
    .padEnd(2, 'S');

  if (attempt === 0) {
    return `${base}-`;
  }
  return `${base.slice(0, 2)}${attempt}-`;
}

export function extractTenantSlugFromRequest(
  headerSlug: string | undefined,
  hostHeader: string | undefined,
): string | null {
  if (headerSlug && headerSlug.trim().length > 0) {
    return headerSlug.trim().toLowerCase();
  }
  const hostname = (hostHeader ?? '').split(':')[0]?.toLowerCase() ?? '';
  const appDomain = (process.env.NEXT_PUBLIC_APP_DOMAIN ?? 'localhost').toLowerCase();
  if (hostname && hostname !== appDomain && hostname.endsWith(`.${appDomain}`)) {
    const candidate = hostname.slice(0, -(appDomain.length + 1));
    if (candidate && !RESERVED_TENANT_SLUGS.has(candidate) && SLUG_REGEX.test(candidate)) {
      return candidate;
    }
  }
  return null;
}
