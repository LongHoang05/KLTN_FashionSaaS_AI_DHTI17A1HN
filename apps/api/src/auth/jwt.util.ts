import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { JwtUserPayload } from './auth.types.js';

export const REFRESH_COOKIE_NAME = 'kltn_refresh_token';
export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60; // 15 minutes (DOC-10)
export const REFRESH_TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days (DOC-10)

const DEV_FALLBACK_SECRET = 'kltn-local-dev-only-jwt-access-secret-min-32-bytes';

function getAccessSecret(): string {
  const secret = process.env.JWT_ACCESS_SECRET;
  if (secret && secret.length >= 32) {
    return secret;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_ACCESS_SECRET must be set (>= 32 bytes) in production');
  }
  return DEV_FALLBACK_SECRET;
}

function base64UrlEncode(input: Buffer | string): string {
  const buf = typeof input === 'string' ? Buffer.from(input, 'utf8') : input;
  return buf.toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function base64UrlDecode(input: string): Buffer {
  const padLen = (4 - (input.length % 4)) % 4;
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat(padLen);
  return Buffer.from(normalized, 'base64');
}

export function signAccessToken(
  payload: Omit<JwtUserPayload, 'iat' | 'exp'>,
  ttlSeconds = ACCESS_TOKEN_TTL_SECONDS,
): string {
  const now = Math.floor(Date.now() / 1000);
  const fullPayload: JwtUserPayload = {
    ...payload,
    iat: now,
    exp: now + ttlSeconds,
  };
  const headerPart = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payloadPart = base64UrlEncode(JSON.stringify(fullPayload));
  const signingInput = `${headerPart}.${payloadPart}`;
  const sig = createHmac('sha256', getAccessSecret()).update(signingInput).digest();
  return `${signingInput}.${base64UrlEncode(sig)}`;
}

export function verifyAccessToken(token: string): JwtUserPayload | null {
  const parts = token.split('.');
  if (parts.length !== 3) {
    return null;
  }
  const [headerPart, payloadPart, sigPart] = parts;
  if (!headerPart || !payloadPart || !sigPart) {
    return null;
  }

  const signingInput = `${headerPart}.${payloadPart}`;
  const expectedSig = createHmac('sha256', getAccessSecret()).update(signingInput).digest();
  const actualSig = base64UrlDecode(sigPart);
  if (expectedSig.length !== actualSig.length || !timingSafeEqual(expectedSig, actualSig)) {
    return null;
  }

  try {
    const header = JSON.parse(base64UrlDecode(headerPart).toString('utf8')) as { alg?: string };
    if (header.alg !== 'HS256') {
      return null;
    }
    const payload = JSON.parse(base64UrlDecode(payloadPart).toString('utf8')) as JwtUserPayload;
    const now = Math.floor(Date.now() / 1000);
    if (!payload.sub || typeof payload.exp !== 'number' || payload.exp <= now) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export function generateOpaqueRefreshToken(): string {
  return randomBytes(48).toString('base64url');
}

export function hashRefreshToken(rawToken: string): string {
  return createHash('sha256').update(rawToken).digest('hex');
}

export function parseCookieValue(cookieHeader: string | undefined, name: string): string | null {
  if (!cookieHeader) {
    return null;
  }
  for (const part of cookieHeader.split(';')) {
    const trimmed = part.trim();
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex <= 0) {
      continue;
    }
    const key = trimmed.slice(0, eqIndex).trim();
    if (key === name) {
      return decodeURIComponent(trimmed.slice(eqIndex + 1).trim());
    }
  }
  return null;
}

export function buildRefreshCookieHeader(rawToken: string): string {
  const secureFlag = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${REFRESH_COOKIE_NAME}=${encodeURIComponent(rawToken)}; HttpOnly; Path=/api/v1/auth; SameSite=Lax; Max-Age=${REFRESH_TOKEN_TTL_SECONDS}${secureFlag}`;
}

export function buildClearRefreshCookieHeader(): string {
  const secureFlag = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${REFRESH_COOKIE_NAME}=; HttpOnly; Path=/api/v1/auth; SameSite=Lax; Max-Age=0${secureFlag}`;
}
