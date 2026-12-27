import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { createHash } from 'node:crypto';
import { PrismaTenantService } from '../common/prisma-tenant.service.js';
import type { CreateConsentDto, UpdateStoreConfigDto } from './store.dto.js';

const SLUG_REGEX = /^[a-z0-9-]+$/;

export interface ActiveTenantContext {
  id: string;
  slug: string;
  name: string;
  themeConfig: Record<string, unknown>;
  contactPhone: string | null;
  contactEmail: string | null;
}

export interface PublicStoreConfig {
  tenantId: string;
  slug: string;
  name: string;
  preset: 'urban-basic' | 'street-vibe';
  themeConfig: Record<string, unknown>;
  contactPhone: string | null;
  contactEmail: string | null;
}

export interface ConsentRecordResult {
  id: string;
  tenantId: string;
  sessionId: string;
  consentType: string;
  policyVersion: string;
  action: string;
  createdAt: string;
}

@Injectable()
export class StoreService {
  constructor(private readonly prismaTenant: PrismaTenantService) {}

  async resolveActiveTenantBySlug(rawSlug: string | undefined): Promise<ActiveTenantContext> {
    const slug = rawSlug?.trim().toLowerCase() ?? '';
    if (!slug || !SLUG_REGEX.test(slug)) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Header X-Tenant-Slug hoặc tham số slug không hợp lệ.',
      });
    }

    const tenant = await this.prismaTenant.client.tenant.findUnique({
      where: { slug },
      select: {
        id: true,
        slug: true,
        name: true,
        status: true,
        themeConfig: true,
        contactPhone: true,
        contactEmail: true,
      },
    });

    if (!tenant) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: `Không tìm thấy cửa hàng "${slug}".`,
      });
    }

    if (tenant.status === 'SUSPENDED') {
      throw new ForbiddenException({
        code: 'TENANT_SUSPENDED',
        message: 'Cửa hàng này hiện đang tạm khóa hoạt động.',
      });
    }

    return {
      id: tenant.id,
      slug: tenant.slug,
      name: tenant.name,
      themeConfig:
        typeof tenant.themeConfig === 'object' && tenant.themeConfig !== null
          ? (tenant.themeConfig as Record<string, unknown>)
          : {},
      contactPhone: tenant.contactPhone,
      contactEmail: tenant.contactEmail,
    };
  }

  async getPublicStoreConfig(slug: string | undefined): Promise<PublicStoreConfig> {
    const tenant = await this.resolveActiveTenantBySlug(slug);
    const preset: 'urban-basic' | 'street-vibe' =
      tenant.themeConfig.preset === 'street-vibe' || tenant.slug === 'street-vibe'
        ? 'street-vibe'
        : 'urban-basic';

    return {
      tenantId: tenant.id,
      slug: tenant.slug,
      name: tenant.name,
      preset,
      themeConfig: tenant.themeConfig,
      contactPhone: tenant.contactPhone,
      contactEmail: tenant.contactEmail,
    };
  }

  async updateStoreConfig(
    tenantId: string,
    dto: UpdateStoreConfigDto,
    actorId?: string,
  ): Promise<PublicStoreConfig> {
    return this.prismaTenant.runInTenant(tenantId, async (tx) => {
      const existing = await tx.tenant.findUnique({
        where: { id: tenantId },
        select: {
          id: true,
          slug: true,
          name: true,
          themeConfig: true,
          contactPhone: true,
          contactEmail: true,
        },
      });

      if (!existing) {
        throw new NotFoundException({
          code: 'NOT_FOUND',
          message: 'Không tìm thấy cửa hàng hiện tại.',
        });
      }

      const currentTheme =
        typeof existing.themeConfig === 'object' && existing.themeConfig !== null
          ? (existing.themeConfig as Record<string, unknown>)
          : {};

      const mergedTheme = dto.themeConfig
        ? ({ ...currentTheme, ...dto.themeConfig } as Prisma.InputJsonValue)
        : undefined;

      const updated = await tx.tenant.update({
        where: { id: tenantId },
        data: {
          ...(dto.name !== undefined ? { name: dto.name } : {}),
          ...(mergedTheme !== undefined ? { themeConfig: mergedTheme } : {}),
          ...(dto.contactPhone !== undefined ? { contactPhone: dto.contactPhone } : {}),
          ...(dto.contactEmail !== undefined ? { contactEmail: dto.contactEmail } : {}),
          ...(dto.bankCode !== undefined ? { bankCode: dto.bankCode } : {}),
          ...(dto.bankAccountNo !== undefined ? { bankAccountNo: dto.bankAccountNo } : {}),
          ...(dto.bankAccountName !== undefined ? { bankAccountName: dto.bankAccountName } : {}),
        },
        select: {
          id: true,
          slug: true,
          name: true,
          themeConfig: true,
          contactPhone: true,
          contactEmail: true,
        },
      });

      await tx.auditLog.create({
        data: {
          tenantId,
          actorId: actorId ?? null,
          actorRole: 'TENANT_ADMIN',
          action: 'STORE_CONFIG_UPDATED',
          entityType: 'tenant',
          entityId: tenantId,
          oldValue: { name: existing.name, themeConfig: existing.themeConfig } as Prisma.InputJsonValue,
          newValue: { name: updated.name, themeConfig: updated.themeConfig } as Prisma.InputJsonValue,
        },
      });

      const themeRecord =
        typeof updated.themeConfig === 'object' && updated.themeConfig !== null
          ? (updated.themeConfig as Record<string, unknown>)
          : {};
      const preset: 'urban-basic' | 'street-vibe' =
        themeRecord.preset === 'street-vibe' || updated.slug === 'street-vibe'
          ? 'street-vibe'
          : 'urban-basic';

      return {
        tenantId: updated.id,
        slug: updated.slug,
        name: updated.name,
        preset,
        themeConfig: themeRecord,
        contactPhone: updated.contactPhone,
        contactEmail: updated.contactEmail,
      };
    });
  }

  async recordConsent(
    slug: string | undefined,
    dto: CreateConsentDto,
    meta: { userId?: string; ip?: string },
  ): Promise<ConsentRecordResult> {
    const tenant = await this.resolveActiveTenantBySlug(slug);
    const ipHash = meta.ip
      ? createHash('sha256').update(meta.ip).digest('hex')
      : null;

    return this.prismaTenant.runInTenant(tenant.id, async (tx) => {
      const created = await tx.consentLog.create({
        data: {
          tenantId: tenant.id,
          userId: meta.userId ?? null,
          sessionId: dto.sessionId,
          consentType: dto.consentType,
          policyVersion: dto.policyVersion,
          action: dto.action,
          ipHash,
        },
      });

      return {
        id: created.id,
        tenantId: created.tenantId,
        sessionId: created.sessionId,
        consentType: created.consentType,
        policyVersion: created.policyVersion,
        action: created.action,
        createdAt: created.createdAt.toISOString(),
      };
    });
  }
}
