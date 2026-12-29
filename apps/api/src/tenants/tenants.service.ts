import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { AuthService } from '../auth/auth.service.js';
import type { AuthSessionResult, RequestMeta } from '../auth/auth.types.js';
import { hashPassword } from '../auth/password.util.js';
import { PrismaTenantService } from '../common/prisma-tenant.service.js';
import type { RegisterShopDto } from './dto/register-shop.dto.js';
import {
  RESERVED_TENANT_SLUGS,
  SLUG_REGEX,
  THEME_PRESETS,
  buildSlugSuggestions,
  deriveOrderPrefix,
  extractTenantSlugFromRequest,
} from './tenant-presets.js';

export interface PublicTenantConfig {
  id: string;
  slug: string;
  name: string;
  status: string;
  orderPrefix: string;
  themeConfig: Prisma.JsonValue;
  contactEmail: string | null;
  contactPhone: string | null;
}

export interface RegisterShopResult {
  tenant: PublicTenantConfig;
  pendingApproval: boolean;
  owner: {
    id: string;
    email: string;
    fullName: string;
  };
  session?: AuthSessionResult;
}

@Injectable()
export class TenantsService {
  constructor(
    private readonly prismaTenant: PrismaTenantService,
    private readonly authService: AuthService,
  ) {}

  async checkSlug(rawSlug: string): Promise<{
    slug: string;
    available: boolean;
    reason?: string;
    suggestions: string[];
  }> {
    const slug = rawSlug.trim().toLowerCase();
    if (!SLUG_REGEX.test(slug)) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Slug phải dài 3–63 ký tự, chỉ gồm chữ thường, số và dấu gạch ngang ở giữa',
      });
    }
    if (RESERVED_TENANT_SLUGS.has(slug)) {
      return {
        slug,
        available: false,
        reason: 'RESERVED_KEYWORD',
        suggestions: buildSlugSuggestions(slug),
      };
    }

    const existing = await this.prismaTenant.client.tenant.findUnique({ where: { slug } });
    if (existing) {
      return {
        slug,
        available: false,
        reason: 'ALREADY_EXISTS',
        suggestions: buildSlugSuggestions(slug),
      };
    }

    return { slug, available: true, suggestions: [] };
  }

  async registerShop(dto: RegisterShopDto, meta: RequestMeta): Promise<RegisterShopResult> {
    const slug = dto.slug.trim().toLowerCase();
    if (!SLUG_REGEX.test(slug) || RESERVED_TENANT_SLUGS.has(slug)) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: `Slug "${slug}" không hợp lệ hoặc thuộc danh sách từ khóa hệ thống bị cấm`,
      });
    }

    const existingSlug = await this.prismaTenant.client.tenant.findUnique({ where: { slug } });
    if (existingSlug) {
      throw new ConflictException({
        code: 'SLUG_CONFLICT',
        message: `Slug "${slug}" đã được sử dụng`,
        details: { suggestions: buildSlugSuggestions(slug) },
      });
    }

    const normalizedEmail = dto.email.trim().toLowerCase();
    const existingEmail = await this.prismaTenant.client.user.findUnique({
      where: { email: normalizedEmail },
    });
    if (existingEmail) {
      throw new ConflictException({
        code: 'VALIDATION_ERROR',
        message: 'Email quản trị đã tồn tại trong hệ thống',
      });
    }

    const passwordHash = await hashPassword(dto.password);
    const themePreset = dto.themePreset ?? 'minimal_navy';
    const themeConfig = THEME_PRESETS[themePreset];
    const orderPrefix = await this.allocateUniqueOrderPrefix(slug);

    // Atomic 1-click onboarding inside a single transaction with SET LOCAL app.tenant_id (FR-TENANT-002/003/005)
    const { tenant, owner } = await this.prismaTenant.client.$transaction(async (tx) => {
      const createdTenant = await tx.tenant.create({
        data: {
          slug,
          name: dto.shopName.trim(),
          status: 'PROVISIONING',
          orderPrefix,
          themeConfig: themeConfig as unknown as Prisma.InputJsonValue,
          contactEmail: normalizedEmail,
          contactPhone: dto.phone.trim(),
        },
      });

      // Bind transaction-local tenant context so FORCE RLS allows inserting tenant-scoped rows
      await tx.$executeRaw`SELECT set_config('app.tenant_id', ${createdTenant.id}, true)`;

      const createdOwner = await tx.user.create({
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
          tenantId: createdTenant.id,
          userId: createdOwner.id,
          role: 'TENANT_ADMIN',
          permissions: {},
        },
      });

      let freePlan = await tx.plan.findUnique({ where: { code: 'FREE' } });
      if (!freePlan) {
        freePlan = await tx.plan.create({
          data: {
            code: 'FREE',
            name: 'Gói Miễn phí (Khởi đầu)',
            maxProducts: 50,
            maxStaff: 2,
            maxVtonMonthly: 20,
            maxGpuSeconds: 1200,
            maxLlmTokens: 100000,
            priceVndMonth: 0,
          },
        });
      }

      const now = new Date();
      const periodEnd = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
      await tx.subscription.create({
        data: {
          tenantId: createdTenant.id,
          planId: freePlan.id,
          status: 'FREE',
          periodStart: now,
          periodEnd,
        },
      });

      // FR-TENANT-003: Seed 2 default fashion categories
      await tx.category.createMany({
        data: [
          { tenantId: createdTenant.id, slug: 'ao', name: 'Áo thời trang', sortOrder: 1 },
          { tenantId: createdTenant.id, slug: 'quan-vay', name: 'Quần & Chân váy', sortOrder: 2 },
        ],
      });

      // Keep tenant in PROVISIONING state until Super Admin explicitly approves & activates (Cách B)
      await tx.auditLog.create({
        data: {
          tenantId: createdTenant.id,
          actorId: createdOwner.id,
          actorRole: 'TENANT_ADMIN',
          action: 'TENANT_REGISTRATION_REQUESTED',
          entityType: 'tenants',
          entityId: createdTenant.id,
          newValue: { slug: createdTenant.slug, themePreset, plan: 'FREE', status: 'PROVISIONING' },
          reason: 'Đăng ký mở cửa hàng mới — chờ Super Admin xét duyệt',
        },
      });

      return { tenant: createdTenant, owner: createdOwner };
    });

    void meta;
    return {
      tenant: this.toPublicConfig(tenant),
      pendingApproval: true,
      owner: {
        id: owner.id,
        email: owner.email,
        fullName: owner.fullName,
      },
    };
  }

  async getCurrentConfig(
    headerSlug: string | undefined,
    hostHeader: string | undefined,
  ): Promise<PublicTenantConfig> {
    const slug = extractTenantSlugFromRequest(headerSlug, hostHeader);
    if (!slug) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Thiếu header X-Tenant-Slug hoặc subdomain cửa hàng',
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

    return this.toPublicConfig(tenant);
  }

  private async allocateUniqueOrderPrefix(slug: string): Promise<string> {
    for (let attempt = 0; attempt < 50; attempt++) {
      const candidate = deriveOrderPrefix(slug, attempt);
      const exists = await this.prismaTenant.client.tenant.findUnique({
        where: { orderPrefix: candidate },
      });
      if (!exists) {
        return candidate;
      }
    }
    throw new ConflictException({
      code: 'SLUG_CONFLICT',
      message: 'Không thể cấp phát tiền tố đơn hàng duy nhất, vui lòng thử slug khác',
    });
  }

  private toPublicConfig(tenant: {
    id: string;
    slug: string;
    name: string;
    status: string;
    orderPrefix: string;
    themeConfig: Prisma.JsonValue;
    contactEmail: string | null;
    contactPhone: string | null;
  }): PublicTenantConfig {
    return {
      id: tenant.id,
      slug: tenant.slug,
      name: tenant.name,
      status: tenant.status,
      orderPrefix: tenant.orderPrefix,
      themeConfig: tenant.themeConfig,
      contactEmail: tenant.contactEmail,
      contactPhone: tenant.contactPhone,
    };
  }
}
