import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import type { User, UserRole } from '@prisma/client';
import { PrismaTenantService } from '../common/prisma-tenant.service.js';
import type { AuthSessionResult, PublicUserProfile, RequestMeta } from './auth.types.js';
import type { LoginDto, RegisterCustomerDto, UpdateProfileDto } from './dto/auth.dto.js';
import {
  ACCESS_TOKEN_TTL_SECONDS,
  REFRESH_TOKEN_TTL_SECONDS,
  generateOpaqueRefreshToken,
  hashRefreshToken,
  signAccessToken,
} from './jwt.util.js';
import { hashPassword, verifyPassword } from './password.util.js';

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_WINDOW_MS = 15 * 60 * 1000;

interface LoginAttemptRecord {
  count: number;
  lockedUntil: number | null;
  firstAttemptAt: number;
}

@Injectable()
export class AuthService {
  private readonly failedLogins = new Map<string, LoginAttemptRecord>();

  constructor(private readonly prismaTenant: PrismaTenantService) {}

  async registerCustomer(
    tenantSlug: string | undefined,
    dto: RegisterCustomerDto,
    meta: RequestMeta,
  ): Promise<AuthSessionResult> {
    const tenant = await this.requireActiveTenantBySlug(tenantSlug);
    const normalizedEmail = dto.email.trim().toLowerCase();

    const existing = await this.prismaTenant.client.user.findUnique({
      where: { email: normalizedEmail },
    });
    if (existing) {
      throw new ConflictException({
        code: 'VALIDATION_ERROR',
        message: 'Email đã tồn tại trong hệ thống',
      });
    }

    const passwordHash = await hashPassword(dto.password);

    const createdUser = await this.prismaTenant.runInTenant(tenant.id, async (tx) => {
      const user = await tx.user.create({
        data: {
          email: normalizedEmail,
          passwordHash,
          fullName: dto.fullName.trim(),
          phone: dto.phone.trim(),
          isSuperAdmin: false,
          isActive: true,
        },
      });
      await tx.tenantMember.create({
        data: {
          tenantId: tenant.id,
          userId: user.id,
          role: 'CUSTOMER',
          permissions: {},
        },
      });
      return user;
    });

    return this.issueSessionForUser(createdUser, tenant.id, 'CUSTOMER', meta);
  }

  async login(
    tenantSlug: string | undefined,
    dto: LoginDto,
    meta: RequestMeta,
  ): Promise<AuthSessionResult> {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const attemptKey = `${normalizedEmail}::${meta.ipAddress ?? 'unknown'}`;
    this.assertNotLocked(attemptKey);

    const user = await this.prismaTenant.client.user.findUnique({
      where: { email: normalizedEmail },
    });

    // Always run scrypt verify (even on missing user) to eliminate timing-based email enumeration.
    const passwordOk = await verifyPassword(dto.password, user?.passwordHash);
    if (!user || !passwordOk || !user.isActive) {
      this.recordFailedAttempt(attemptKey);
      throw new UnauthorizedException({
        code: 'UNAUTHORIZED',
        message: 'Sai email hoặc mật khẩu',
      });
    }

    this.failedLogins.delete(attemptKey);

    let role: UserRole;
    let tenantId: string | null = null;

    if (user.isSuperAdmin && !tenantSlug) {
      role = 'SUPER_ADMIN';
    } else if (tenantSlug) {
      const tenant = await this.requireActiveTenantBySlug(tenantSlug);
      if (user.isSuperAdmin) {
        role = 'SUPER_ADMIN';
        tenantId = tenant.id;
      } else {
        const membership = await this.prismaTenant.runInTenant(tenant.id, (tx) =>
          tx.tenantMember.findUnique({
            where: { tenantId_userId: { tenantId: tenant.id, userId: user.id } },
          }),
        );
        if (!membership || !membership.isActive) {
          throw new ForbiddenException({
            code: 'FORBIDDEN',
            message: 'Tài khoản không thuộc cửa hàng này',
          });
        }
        role = membership.role;
        tenantId = tenant.id;
      }
    } else {
      // Fallback login without tenant header: allow Super Admin or single-tenant member lookup.
      if (user.isSuperAdmin) {
        role = 'SUPER_ADMIN';
      } else {
        throw new BadRequestException({
          code: 'VALIDATION_ERROR',
          message: 'Thiếu ngữ cảnh cửa hàng (header X-Tenant-Slug)',
        });
      }
    }

    const updatedUser = await this.prismaTenant.client.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    return this.issueSessionForUser(updatedUser, tenantId, role, meta);
  }

  async refresh(
    rawRefreshToken: string | null,
    tenantSlug: string | undefined,
    meta: RequestMeta,
  ): Promise<AuthSessionResult> {
    if (!rawRefreshToken) {
      throw new UnauthorizedException({
        code: 'UNAUTHORIZED',
        message: 'Thiếu refresh token cookie',
      });
    }

    const tokenHash = hashRefreshToken(rawRefreshToken);
    const existing = await this.prismaTenant.client.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!existing || existing.revokedAt || existing.expiresAt <= new Date() || !existing.user.isActive) {
      throw new UnauthorizedException({
        code: 'UNAUTHORIZED',
        message: 'Refresh token hết hạn hoặc đã bị thu hồi',
      });
    }

    // Revoke the old token immediately (refresh token rotation)
    await this.prismaTenant.client.refreshToken.update({
      where: { id: existing.id },
      data: { revokedAt: new Date() },
    });

    let role: UserRole = existing.user.isSuperAdmin ? 'SUPER_ADMIN' : 'CUSTOMER';
    let tenantId: string | null = null;

    if (tenantSlug) {
      const tenant = await this.requireActiveTenantBySlug(tenantSlug);
      tenantId = tenant.id;
      if (!existing.user.isSuperAdmin) {
        const membership = await this.prismaTenant.runInTenant(tenant.id, (tx) =>
          tx.tenantMember.findUnique({
            where: { tenantId_userId: { tenantId: tenant.id, userId: existing.user.id } },
          }),
        );
        if (!membership || !membership.isActive) {
          throw new ForbiddenException({
            code: 'FORBIDDEN',
            message: 'Tài khoản không còn quyền truy cập cửa hàng này',
          });
        }
        role = membership.role;
      }
    }

    return this.issueSessionForUser(existing.user, tenantId, role, meta);
  }

  async logout(rawRefreshToken: string | null): Promise<{ loggedOut: true }> {
    if (rawRefreshToken) {
      const tokenHash = hashRefreshToken(rawRefreshToken);
      await this.prismaTenant.client.refreshToken.updateMany({
        where: { tokenHash, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    return { loggedOut: true };
  }

  async getProfile(userId: string, role: UserRole, tenantId: string | null): Promise<PublicUserProfile> {
    const user = await this.prismaTenant.client.user.findUnique({
      where: { id: userId },
    });
    if (!user) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Không tìm thấy tài khoản' });
    }
    return this.toPublicUser(user, role, tenantId);
  }

  async updateProfile(
    userId: string,
    role: UserRole,
    tenantId: string | null,
    dto: UpdateProfileDto,
  ): Promise<PublicUserProfile> {
    const updated = await this.prismaTenant.client.user.update({
      where: { id: userId },
      data: {
        ...(dto.fullName !== undefined ? { fullName: dto.fullName.trim() } : {}),
        ...(dto.phone !== undefined ? { phone: dto.phone.trim() } : {}),
      },
    });
    return this.toPublicUser(updated, role, tenantId);
  }

  async issueSessionForUser(
    user: User,
    tenantId: string | null,
    role: UserRole,
    meta: RequestMeta,
  ): Promise<AuthSessionResult> {
    const accessToken = signAccessToken({
      sub: user.id,
      email: user.email,
      fullName: user.fullName,
      role,
      tenantId,
      isSuperAdmin: user.isSuperAdmin,
    });

    const rawRefreshToken = generateOpaqueRefreshToken();
    const tokenHash = hashRefreshToken(rawRefreshToken);
    const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_SECONDS * 1000);

    await this.prismaTenant.client.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash,
        userAgent: meta.userAgent?.slice(0, 255) ?? null,
        ipAddress: meta.ipAddress?.slice(0, 64) ?? null,
        expiresAt,
      },
    });

    return {
      accessToken,
      expiresIn: ACCESS_TOKEN_TTL_SECONDS,
      refreshToken: rawRefreshToken,
      user: this.toPublicUser(user, role, tenantId),
    };
  }

  private toPublicUser(user: User, role: UserRole, tenantId: string | null): PublicUserProfile {
    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      phone: user.phone,
      role,
      tenantId,
      isSuperAdmin: user.isSuperAdmin,
      lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
    };
  }

  private async requireActiveTenantBySlug(tenantSlug: string | undefined) {
    const slug = tenantSlug?.trim().toLowerCase();
    if (!slug) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Thiếu header X-Tenant-Slug xác định cửa hàng',
      });
    }
    const tenant = await this.prismaTenant.client.tenant.findUnique({ where: { slug } });
    if (!tenant) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: `Không tìm thấy cửa hàng "${slug}"`,
      });
    }
    if (tenant.status === 'SUSPENDED') {
      throw new ForbiddenException({
        code: 'TENANT_SUSPENDED',
        message: 'Cửa hàng hiện đang tạm ngưng hoạt động',
      });
    }
    if (tenant.status === 'PROVISIONING') {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'Cửa hàng đang chờ quản trị nền tảng xét duyệt kích hoạt',
      });
    }
    return tenant;
  }

  private assertNotLocked(key: string): void {
    const now = Date.now();
    const record = this.failedLogins.get(key);
    if (!record) return;
    if (record.lockedUntil && record.lockedUntil > now) {
      throw new HttpException(
        {
          code: 'RATE_LIMITED',
          message: 'Đăng nhập sai quá 5 lần. Vui lòng thử lại sau 15 phút',
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    if (now - record.firstAttemptAt > LOCKOUT_WINDOW_MS) {
      this.failedLogins.delete(key);
    }
  }

  private recordFailedAttempt(key: string): void {
    const now = Date.now();
    const current = this.failedLogins.get(key);
    if (!current || now - current.firstAttemptAt > LOCKOUT_WINDOW_MS) {
      this.failedLogins.set(key, { count: 1, lockedUntil: null, firstAttemptAt: now });
      return;
    }
    const nextCount = current.count + 1;
    this.failedLogins.set(key, {
      count: nextCount,
      firstAttemptAt: current.firstAttemptAt,
      lockedUntil: nextCount >= MAX_FAILED_ATTEMPTS ? now + LOCKOUT_WINDOW_MS : null,
    });
  }
}
