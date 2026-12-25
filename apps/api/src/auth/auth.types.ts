import type { UserRole } from '@prisma/client';
import type { RequestWithCorrelationId } from '../common/correlation-id.middleware.js';

export interface JwtUserPayload {
  sub: string;
  email: string;
  fullName: string;
  role: UserRole;
  tenantId: string | null;
  isSuperAdmin: boolean;
  iat: number;
  exp: number;
}

export interface AuthenticatedRequest extends RequestWithCorrelationId {
  user?: JwtUserPayload;
  tenantId?: string;
  tenantSlug?: string;
}

export interface PublicUserProfile {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: UserRole;
  tenantId: string | null;
  isSuperAdmin: boolean;
  lastLoginAt: string | null;
}

export interface AuthSessionResult {
  accessToken: string;
  expiresIn: number;
  refreshToken: string;
  user: PublicUserProfile;
}

export interface RequestMeta {
  userAgent?: string;
  ipAddress?: string;
}
