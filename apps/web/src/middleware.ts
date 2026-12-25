import { NextResponse, type NextRequest } from 'next/server';

const RESERVED_SUBDOMAINS = new Set(['www', 'api', 'admin', 'app', 'localhost']);
const SLUG_REGEX = /^[a-z0-9-]+$/;

function resolveTenantSlug(request: NextRequest): string | null {
  const pathMatch = request.nextUrl.pathname.match(/^\/s\/([a-z0-9-]+)(?:\/|$)/i);
  if (pathMatch?.[1]) {
    return pathMatch[1].toLowerCase();
  }

  const hostHeader = request.headers.get('host') ?? '';
  const hostname = hostHeader.split(':')[0]?.toLowerCase() ?? '';
  const appDomain = (process.env.NEXT_PUBLIC_APP_DOMAIN ?? 'localhost').toLowerCase();

  if (hostname && hostname !== appDomain && hostname.endsWith(`.${appDomain}`)) {
    const candidate = hostname.slice(0, -(appDomain.length + 1));
    if (candidate && !RESERVED_SUBDOMAINS.has(candidate) && SLUG_REGEX.test(candidate)) {
      return candidate;
    }
  }

  return null;
}

export function middleware(request: NextRequest): NextResponse {
  const tenantSlug = resolveTenantSlug(request);
  const requestHeaders = new Headers(request.headers);

  if (tenantSlug) {
    requestHeaders.set('x-tenant-slug', tenantSlug);
  }

  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });

  if (tenantSlug) {
    response.headers.set('x-tenant-slug', tenantSlug);
  }

  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
