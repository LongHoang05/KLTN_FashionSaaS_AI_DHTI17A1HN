import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { JwtUserPayload } from '../auth/auth.types.js';
import { hashPassword } from '../auth/password.util.js';
import { PrismaTenantService } from '../common/prisma-tenant.service.js';
import {
  RESERVED_TENANT_SLUGS,
  SLUG_REGEX,
  buildSlugSuggestions,
  deriveOrderPrefix,
} from '../tenants/tenant-presets.js';
import type {
  CancelVtonJobDto,
  CreateTenantByAdminDto,
  QueryAiUsageLogsDto,
  QueryTenantsDto,
  RenewSubscriptionDto,
  ResetOwnerPasswordDto,
  UpdatePlanDto,
  UpdateTenantPlanDto,
  UpdateTenantStatusDto,
  UpdateTenantThemeDto,
} from './dto/platform.dto.js';

export type QuotaAlertLevel = 'OK' | 'WARNING_80' | 'EXHAUSTED_100';
export type RenewalState = 'FREE' | 'ACTIVE' | 'EXPIRING_SOON' | 'EXPIRED';

export interface TenantSubscriptionSummary {
  status: string;
  priceVndMonth: number;
  periodStart: string | null;
  periodEnd: string | null;
  daysRemaining: number | null;
  renewalState: RenewalState;
}

export interface SuperAdminTenantItem {
  id: string;
  slug: string;
  name: string;
  status: string;
  orderPrefix: string;
  contactEmail: string | null;
  suspendedReason: string | null;
  createdAt: string;
  planCode: string;
  planName: string;
  subscription: TenantSubscriptionSummary;
  usage: {
    vtonUsed: number;
    maxVtonMonthly: number;
    gpuSecondsUsed: number;
    maxGpuSeconds: number;
    llmTokensUsed: number;
    maxLlmTokens: number;
    vtonPct: number;
    llmPct: number;
    alertLevel: QuotaAlertLevel;
  };
}

export interface PlatformOverviewResult {
  tenants: {
    total: number;
    active: number;
    suspended: number;
    provisioning: number;
    proCount: number;
    freeCount: number;
  };
  billing: {
    mrrVnd: number;
    arrVnd: number;
    paidActiveTenants: number;
    expiringSoonCount: number;
    expiredCount: number;
  };
  vtonQueue: {
    validating: number;
    queued: number;
    processing: number;
    completed24h: number;
    failed24h: number;
    cacheHitRatePct: number;
  };
  aiResources24h: {
    totalCalls: number;
    totalTokensGenerated: number;
    totalGpuSeconds: number;
    peakVramMb: number;
    errorCount: number;
    errorRatePct: number;
  };
  topTenantsByUsage: SuperAdminTenantItem[];
  recentAuditLogs: Array<{
    id: string;
    tenantId: string | null;
    tenantSlug: string | null;
    actorRole: string;
    action: string;
    entityType: string;
    reason: string | null;
    createdAt: string;
  }>;
}

const DEFAULT_PLANS: Record<
  'FREE' | 'PRO',
  {
    code: 'FREE' | 'PRO';
    name: string;
    maxProducts: number;
    maxStaff: number;
    maxVtonMonthly: number;
    maxGpuSeconds: number;
    maxLlmTokens: number;
    priceVndMonth: number;
  }
> = {
  FREE: {
    code: 'FREE',
    name: 'Gói Miễn phí (Khởi đầu)',
    maxProducts: 50,
    maxStaff: 2,
    maxVtonMonthly: 20,
    maxGpuSeconds: 1200,
    maxLlmTokens: 100000,
    priceVndMonth: 0,
  },
  PRO: {
    code: 'PRO',
    name: 'Gói Chuyên nghiệp (PRO)',
    maxProducts: 1000,
    maxStaff: 15,
    maxVtonMonthly: 200,
    maxGpuSeconds: 12000,
    maxLlmTokens: 2000000,
    priceVndMonth: 499000,
  },
};

function computePct(used: number, max: number): number {
  if (max <= 0) return 0;
  return Math.min(100, Math.round((used / max) * 100));
}

function resolveQuotaAlert(vtonPct: number, llmPct: number): QuotaAlertLevel {
  const peak = Math.max(vtonPct, llmPct);
  if (peak >= 100) return 'EXHAUSTED_100';
  if (peak >= 80) return 'WARNING_80';
  return 'OK';
}

const UNSAFE_CSS_PATTERN = /<\/style|<script|@import|javascript:|expression\s*\(|-moz-binding|behavior\s*:/i;

function validateSafeCustomCss(rawCss: string | undefined): string | undefined {
  if (rawCss === undefined) return undefined;
  const trimmed = rawCss.trim();
  if (!trimmed) return '';
  if (trimmed.length > 32768) {
    throw new BadRequestException({
      code: 'VALIDATION_ERROR',
      message: 'File CSS tùy chỉnh vượt quá giới hạn 32KB',
    });
  }
  if (UNSAFE_CSS_PATTERN.test(trimmed)) {
    throw new BadRequestException({
      code: 'UNSAFE_CSS_REJECTED',
      message:
        'File CSS chứa cú pháp bị chặn vì lý do bảo mật (@import, <script>, </style>, javascript:, expression()).',
    });
  }
  return trimmed;
}

function buildSubscriptionSummary(
  sub:
    | {
        status?: string;
        periodStart?: Date | null;
        periodEnd?: Date | null;
        plan?: { code: string; priceVndMonth?: number } | null;
      }
    | undefined,
): TenantSubscriptionSummary {
  const planCode = sub?.plan?.code ?? 'FREE';
  const priceVndMonth =
    sub?.plan?.priceVndMonth ?? (planCode === 'PRO' ? DEFAULT_PLANS.PRO.priceVndMonth : 0);
  const periodStart = sub?.periodStart ? sub.periodStart.toISOString() : null;
  const periodEnd = sub?.periodEnd ? sub.periodEnd.toISOString() : null;
  const daysRemaining = sub?.periodEnd
    ? Math.ceil((sub.periodEnd.getTime() - Date.now()) / (24 * 60 * 60 * 1000))
    : null;

  let renewalState: RenewalState = 'FREE';
  if (priceVndMonth > 0 || planCode === 'PRO') {
    if (daysRemaining !== null && daysRemaining <= 0) {
      renewalState = 'EXPIRED';
    } else if (daysRemaining !== null && daysRemaining <= 7) {
      renewalState = 'EXPIRING_SOON';
    } else {
      renewalState = 'ACTIVE';
    }
  }

  return {
    status: sub?.status ?? 'FREE',
    priceVndMonth,
    periodStart,
    periodEnd,
    daysRemaining,
    renewalState,
  };
}

@Injectable()
export class PlatformService {
  constructor(private readonly prismaTenant: PrismaTenantService) {}

  private runAsSuperAdmin<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    return this.prismaTenant.client.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.is_super_admin', 'true', true)`;
      return fn(tx);
    });
  }

  async listTenants(query: QueryTenantsDto): Promise<SuperAdminTenantItem[]> {
    const search = query.search?.trim();
    const where: Prisma.TenantWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { slug: { contains: search, mode: 'insensitive' } },
              { contactEmail: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const tenants = await this.runAsSuperAdmin((tx) =>
      tx.tenant.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        include: {
          subscriptions: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            include: { plan: true },
          },
        },
      }),
    );

    return tenants.map((t) => {
      const sub = t.subscriptions[0];
      const plan = sub?.plan;
      const maxVton = plan?.maxVtonMonthly ?? DEFAULT_PLANS.FREE.maxVtonMonthly;
      const maxGpu = plan?.maxGpuSeconds ?? DEFAULT_PLANS.FREE.maxGpuSeconds;
      const maxLlm = plan?.maxLlmTokens ?? DEFAULT_PLANS.FREE.maxLlmTokens;
      const vtonUsed = sub?.vtonUsed ?? 0;
      const gpuSecondsUsed = sub?.gpuSecondsUsed ?? 0;
      const llmTokensUsed = sub?.llmTokensUsed ?? 0;
      const vtonPct = computePct(vtonUsed, maxVton);
      const llmPct = computePct(llmTokensUsed, maxLlm);

      return {
        id: t.id,
        slug: t.slug,
        name: t.name,
        status: t.status,
        orderPrefix: t.orderPrefix,
        contactEmail: t.contactEmail,
        suspendedReason: t.suspendedReason,
        createdAt: t.createdAt.toISOString(),
        planCode: plan?.code ?? 'FREE',
        planName: plan?.name ?? DEFAULT_PLANS.FREE.name,
        subscription: buildSubscriptionSummary(sub),
        usage: {
          vtonUsed,
          maxVtonMonthly: maxVton,
          gpuSecondsUsed,
          maxGpuSeconds: maxGpu,
          llmTokensUsed,
          maxLlmTokens: maxLlm,
          vtonPct,
          llmPct,
          alertLevel: resolveQuotaAlert(vtonPct, llmPct),
        },
      };
    });
  }

  async getOverview(): Promise<PlatformOverviewResult> {
    const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const [tenants, telemetry] = await Promise.all([
      this.listTenants({}),
      this.runAsSuperAdmin(async (tx) => {
        const vtonJobs24h = await tx.vtonJob.findMany({
          where: { createdAt: { gte: since24h } },
          select: { status: true, isCacheHit: true },
        });
        const activeVtonJobs = await tx.vtonJob.findMany({
          where: { status: { in: ['VALIDATING', 'QUEUED', 'PROCESSING'] } },
          select: { status: true },
        });
        const aiLogs24h = await tx.aiUsageLog.findMany({
          where: { createdAt: { gte: since24h } },
          select: {
            tokensGenerated: true,
            gpuSeconds: true,
            vramPeakMb: true,
            status: true,
          },
        });
        const auditLogs = await tx.auditLog.findMany({
          orderBy: { createdAt: 'desc' },
          take: 8,
          include: { tenant: { select: { slug: true } } },
        });
        return { vtonJobs24h, activeVtonJobs, aiLogs24h, auditLogs };
      }),
    ]);

    const { vtonJobs24h, activeVtonJobs, aiLogs24h, auditLogs } = telemetry;

    const active = tenants.filter((t) => t.status === 'ACTIVE').length;
    const suspended = tenants.filter((t) => t.status === 'SUSPENDED').length;
    const provisioning = tenants.filter((t) => t.status === 'PROVISIONING').length;
    const proCount = tenants.filter((t) => t.planCode === 'PRO').length;
    const freeCount = tenants.length - proCount;

    const paidActive = tenants.filter(
      (t) =>
        t.status === 'ACTIVE' &&
        t.subscription.priceVndMonth > 0 &&
        t.subscription.renewalState !== 'EXPIRED',
    );
    const mrrVnd = paidActive.reduce((sum, t) => sum + t.subscription.priceVndMonth, 0);
    const expiringSoonCount = tenants.filter(
      (t) => t.status === 'ACTIVE' && t.subscription.renewalState === 'EXPIRING_SOON',
    ).length;
    const expiredCount = tenants.filter(
      (t) => t.subscription.renewalState === 'EXPIRED',
    ).length;

    const validating = activeVtonJobs.filter((j) => j.status === 'VALIDATING').length;
    const queued = activeVtonJobs.filter((j) => j.status === 'QUEUED').length;
    const processing = activeVtonJobs.filter((j) => j.status === 'PROCESSING').length;
    const completed24h = vtonJobs24h.filter((j) => j.status === 'COMPLETED').length;
    const failed24h = vtonJobs24h.filter(
      (j) => j.status === 'FAILED' || j.status === 'TIMEOUT' || j.status === 'REJECTED',
    ).length;
    const cacheHits = vtonJobs24h.filter((j) => j.isCacheHit).length;
    const cacheHitRatePct =
      vtonJobs24h.length > 0 ? Math.round((cacheHits / vtonJobs24h.length) * 100) : 0;

    let totalTokensGenerated = 0;
    let totalGpuSeconds = 0;
    let peakVramMb = 0;
    let errorCount = 0;

    for (const log of aiLogs24h) {
      totalTokensGenerated += log.tokensGenerated ?? 0;
      totalGpuSeconds += log.gpuSeconds ?? 0;
      if ((log.vramPeakMb ?? 0) > peakVramMb) {
        peakVramMb = log.vramPeakMb ?? 0;
      }
      if (log.status !== 'SUCCESS' && log.status !== 'CACHE_HIT') {
        errorCount += 1;
      }
    }

    const errorRatePct =
      aiLogs24h.length > 0 ? Number(((errorCount / aiLogs24h.length) * 100).toFixed(1)) : 0;

    const topTenantsByUsage = [...tenants]
      .sort((a, b) => b.usage.vtonPct - a.usage.vtonPct || b.usage.gpuSecondsUsed - a.usage.gpuSecondsUsed)
      .slice(0, 5);

    return {
      tenants: {
        total: tenants.length,
        active,
        suspended,
        provisioning,
        proCount,
        freeCount,
      },
      billing: {
        mrrVnd,
        arrVnd: mrrVnd * 12,
        paidActiveTenants: paidActive.length,
        expiringSoonCount,
        expiredCount,
      },
      vtonQueue: {
        validating,
        queued,
        processing,
        completed24h,
        failed24h,
        cacheHitRatePct,
      },
      aiResources24h: {
        totalCalls: aiLogs24h.length,
        totalTokensGenerated,
        totalGpuSeconds: Number(totalGpuSeconds.toFixed(2)),
        peakVramMb,
        errorCount,
        errorRatePct,
      },
      topTenantsByUsage,
      recentAuditLogs: auditLogs.map((a) => ({
        id: a.id,
        tenantId: a.tenantId,
        tenantSlug: a.tenant?.slug ?? null,
        actorRole: a.actorRole,
        action: a.action,
        entityType: a.entityType,
        reason: a.reason,
        createdAt: a.createdAt.toISOString(),
      })),
    };
  }

  async updateTenantStatus(
    tenantId: string,
    dto: UpdateTenantStatusDto,
    actor: JwtUserPayload,
  ): Promise<{ id: string; slug: string; status: string; suspendedReason: string | null }> {
    const cleanReason = dto.reason.trim();
    if (cleanReason.length < 5) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Bắt buộc nhập lý do tối thiểu 5 ký tự khi thay đổi trạng thái cửa hàng',
      });
    }

    const existing = await this.prismaTenant.client.tenant.findUnique({ where: { id: tenantId } });
    if (!existing) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'Không tìm thấy cửa hàng yêu cầu',
      });
    }

    const updated = await this.prismaTenant.runInTenant(tenantId, async (tx) => {
      const next = await tx.tenant.update({
        where: { id: tenantId },
        data: {
          status: dto.status,
          suspendedReason: dto.status === 'SUSPENDED' ? cleanReason : null,
        },
      });

      const action =
        existing.status === 'PROVISIONING' && dto.status === 'ACTIVE'
          ? 'TENANT_APPROVED'
          : dto.status === 'SUSPENDED'
            ? 'TENANT_SUSPENDED'
            : 'TENANT_REACTIVATED';

      await tx.auditLog.create({
        data: {
          tenantId,
          actorId: actor.sub,
          actorRole: actor.role,
          action,
          entityType: 'tenants',
          entityId: tenantId,
          oldValue: { status: existing.status, suspendedReason: existing.suspendedReason },
          newValue: { status: next.status, suspendedReason: next.suspendedReason },
          reason: cleanReason,
        },
      });

      return next;
    });

    return {
      id: updated.id,
      slug: updated.slug,
      status: updated.status,
      suspendedReason: updated.suspendedReason,
    };
  }

  async createTenantDirect(
    dto: CreateTenantByAdminDto,
    actor: JwtUserPayload,
  ): Promise<{
    tenant: { id: string; slug: string; name: string; status: string; orderPrefix: string; planCode: string };
    owner: { email: string; fullName: string };
  }> {
    const slug = dto.slug.trim().toLowerCase();
    if (!SLUG_REGEX.test(slug) || RESERVED_TENANT_SLUGS.has(slug)) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: `Slug "${slug}" không hợp lệ hoặc thuộc từ khóa hệ thống bị cấm`,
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
        message: 'Email chủ cửa hàng đã tồn tại trong hệ thống',
      });
    }

    let orderPrefix = deriveOrderPrefix(slug, 0);
    for (let attempt = 0; attempt < 50; attempt++) {
      const candidate = deriveOrderPrefix(slug, attempt);
      const exists = await this.prismaTenant.client.tenant.findUnique({
        where: { orderPrefix: candidate },
      });
      if (!exists) {
        orderPrefix = candidate;
        break;
      }
    }

    const passwordHash = await hashPassword(dto.password);

    const created = await this.prismaTenant.client.$transaction(async (tx) => {
      const tenant = await tx.tenant.create({
        data: {
          slug,
          name: dto.shopName.trim(),
          status: 'ACTIVE',
          orderPrefix,
          themeConfig: {
            color_primary: '#18181B',
            color_accent: '#0F766E',
            color_surface: '#FFFFFF',
            font_family: 'Be Vietnam Pro',
          },
          contactEmail: normalizedEmail,
          contactPhone: dto.phone.trim(),
        },
      });

      await tx.$executeRaw`SELECT set_config('app.tenant_id', ${tenant.id}, true)`;
      await tx.$executeRaw`SELECT set_config('app.is_super_admin', 'true', true)`;

      const owner = await tx.user.create({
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
          userId: owner.id,
          role: 'TENANT_ADMIN',
          permissions: {},
        },
      });

      let plan = await tx.plan.findUnique({ where: { code: dto.planCode } });
      if (!plan) {
        plan = await tx.plan.create({ data: DEFAULT_PLANS[dto.planCode] });
      }

      const now = new Date();
      const periodEnd = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
      await tx.subscription.create({
        data: {
          tenantId: tenant.id,
          planId: plan.id,
          status: dto.planCode === 'PRO' ? 'SUB_ACTIVE' : 'FREE',
          periodStart: now,
          periodEnd,
        },
      });

      await tx.category.createMany({
        data: [
          { tenantId: tenant.id, slug: 'ao', name: 'Áo', sortOrder: 1 },
          { tenantId: tenant.id, slug: 'quan-vay', name: 'Quần & Váy', sortOrder: 2 },
        ],
      });

      await tx.auditLog.create({
        data: {
          tenantId: tenant.id,
          actorId: actor.sub,
          actorRole: actor.role,
          action: 'TENANT_PROVISIONED_BY_SUPER_ADMIN',
          entityType: 'tenants',
          entityId: tenant.id,
          newValue: { slug: tenant.slug, planCode: dto.planCode, status: 'ACTIVE' },
          reason: `Super Admin khởi tạo trực tiếp cửa hàng gói ${dto.planCode}`,
        },
      });

      return { tenant, owner };
    });

    return {
      tenant: {
        id: created.tenant.id,
        slug: created.tenant.slug,
        name: created.tenant.name,
        status: created.tenant.status,
        orderPrefix: created.tenant.orderPrefix,
        planCode: dto.planCode,
      },
      owner: {
        email: created.owner.email,
        fullName: created.owner.fullName,
      },
    };
  }

  async updateTenantPlan(
    tenantId: string,
    dto: UpdateTenantPlanDto,
    actor: JwtUserPayload,
  ): Promise<{ tenantId: string; planCode: string; status: string }> {
    const tenant = await this.prismaTenant.client.tenant.findUnique({ where: { id: tenantId } });
    if (!tenant) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'Không tìm thấy cửa hàng yêu cầu',
      });
    }

    const result = await this.prismaTenant.runInTenant(tenantId, async (tx) => {
      let targetPlan = await tx.plan.findUnique({ where: { code: dto.planCode } });
      if (!targetPlan) {
        targetPlan = await tx.plan.create({ data: DEFAULT_PLANS[dto.planCode] });
      }

      const currentSub = await tx.subscription.findFirst({
        where: { tenantId },
        orderBy: { createdAt: 'desc' },
        include: { plan: true },
      });

      const nextStatus = dto.planCode === 'PRO' ? 'SUB_ACTIVE' : 'FREE';
      const now = new Date();
      const periodEnd = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

      if (currentSub) {
        await tx.subscription.update({
          where: { id: currentSub.id },
          data: {
            planId: targetPlan.id,
            status: nextStatus,
            ...(dto.resetUsage ? { vtonUsed: 0, gpuSecondsUsed: 0, llmTokensUsed: 0 } : {}),
            periodEnd,
          },
        });
      } else {
        await tx.subscription.create({
          data: {
            tenantId,
            planId: targetPlan.id,
            status: nextStatus,
            periodStart: now,
            periodEnd,
          },
        });
      }

      await tx.auditLog.create({
        data: {
          tenantId,
          actorId: actor.sub,
          actorRole: actor.role,
          action: 'TENANT_PLAN_UPDATED',
          entityType: 'subscriptions',
          entityId: currentSub?.id ?? tenantId,
          oldValue: { planCode: currentSub?.plan.code ?? null },
          newValue: { planCode: targetPlan.code, resetUsage: Boolean(dto.resetUsage) },
          reason: dto.reason.trim(),
        },
      });

      return { tenantId, planCode: targetPlan.code, status: nextStatus };
    });

    return result;
  }

  async listAiUsageLogs(query: QueryAiUsageLogsDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 25;
    const where: Prisma.AiUsageLogWhereInput = {
      ...(query.tenantId ? { tenantId: query.tenantId } : {}),
      ...(query.featureType ? { featureType: query.featureType } : {}),
      ...(query.status ? { status: query.status } : {}),
    };

    const { items, total, agg } = await this.runAsSuperAdmin(async (tx) => {
      const rows = await tx.aiUsageLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          tenant: { select: { slug: true, name: true } },
        },
      });
      const count = await tx.aiUsageLog.count({ where });
      const aggregate = await tx.aiUsageLog.aggregate({
        where,
        _sum: { tokensGenerated: true, gpuSeconds: true, computeMs: true },
        _max: { vramPeakMb: true },
      });
      return { items: rows, total: count, agg: aggregate };
    });

    return {
      items: items.map((row) => ({
        id: row.id,
        tenantId: row.tenantId,
        tenantSlug: row.tenant.slug,
        tenantName: row.tenant.name,
        featureType: row.featureType,
        modelName: row.modelName,
        tokensPrompt: row.tokensPrompt ?? 0,
        tokensGenerated: row.tokensGenerated ?? 0,
        computeMs: row.computeMs,
        gpuSeconds: Number((row.gpuSeconds ?? 0).toFixed(2)),
        vramPeakMb: row.vramPeakMb ?? 0,
        isCacheHit: row.isCacheHit,
        quotaCharged: row.quotaCharged,
        status: row.status,
        errorCode: row.errorCode,
        createdAt: row.createdAt.toISOString(),
      })),
      summary: {
        totalCalls: total,
        totalTokensGenerated: agg._sum.tokensGenerated ?? 0,
        totalGpuSeconds: Number((agg._sum.gpuSeconds ?? 0).toFixed(2)),
        totalComputeMs: agg._sum.computeMs ?? 0,
        maxVramPeakMb: agg._max.vramPeakMb ?? 0,
      },
      meta: { page, limit, total },
    };
  }

  async listAuditLogs(tenantId?: string, limit = 50) {
    const safeLimit = Math.min(100, Math.max(1, limit));
    const logs = await this.runAsSuperAdmin((tx) =>
      tx.auditLog.findMany({
        where: tenantId ? { tenantId } : undefined,
        orderBy: { createdAt: 'desc' },
        take: safeLimit,
        include: {
          tenant: { select: { slug: true, name: true } },
          actor: { select: { email: true, fullName: true } },
        },
      }),
    );

    return logs.map((row) => ({
      id: row.id,
      tenantId: row.tenantId,
      tenantSlug: row.tenant?.slug ?? null,
      tenantName: row.tenant?.name ?? null,
      actorEmail: row.actor?.email ?? null,
      actorName: row.actor?.fullName ?? null,
      actorRole: row.actorRole,
      action: row.action,
      entityType: row.entityType,
      entityId: row.entityId,
      reason: row.reason,
      createdAt: row.createdAt.toISOString(),
    }));
  }

  async listPlans() {
    const [plans, subs] = await Promise.all([
      this.prismaTenant.client.plan.findMany({
        orderBy: { priceVndMonth: 'asc' },
      }),
      this.runAsSuperAdmin((tx) =>
        tx.subscription.findMany({
          select: { planId: true, tenantId: true },
        }),
      ),
    ]);

    const countByPlan = new Map<string, Set<string>>();
    for (const s of subs) {
      const set = countByPlan.get(s.planId) ?? new Set<string>();
      set.add(s.tenantId);
      countByPlan.set(s.planId, set);
    }

    return plans.map((p) => ({
      id: p.id,
      code: p.code,
      name: p.name,
      maxProducts: p.maxProducts,
      maxStaff: p.maxStaff,
      maxVtonMonthly: p.maxVtonMonthly,
      maxGpuSeconds: p.maxGpuSeconds,
      maxLlmTokens: p.maxLlmTokens,
      priceVndMonth: p.priceVndMonth,
      isActive: p.isActive,
      tenantCount: countByPlan.get(p.id)?.size ?? 0,
      updatedAt: p.updatedAt.toISOString(),
    }));
  }

  async updatePlan(planId: string, dto: UpdatePlanDto, actor: JwtUserPayload) {
    const existing = await this.prismaTenant.client.plan.findUnique({ where: { id: planId } });
    if (!existing) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'Không tìm thấy gói thuê bao yêu cầu',
      });
    }

    const updated = await this.runAsSuperAdmin(async (tx) => {
      const next = await tx.plan.update({
        where: { id: planId },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.maxProducts !== undefined ? { maxProducts: dto.maxProducts } : {}),
          ...(dto.maxStaff !== undefined ? { maxStaff: dto.maxStaff } : {}),
          ...(dto.maxVtonMonthly !== undefined ? { maxVtonMonthly: dto.maxVtonMonthly } : {}),
          ...(dto.maxGpuSeconds !== undefined ? { maxGpuSeconds: dto.maxGpuSeconds } : {}),
          ...(dto.maxLlmTokens !== undefined ? { maxLlmTokens: dto.maxLlmTokens } : {}),
          ...(dto.priceVndMonth !== undefined ? { priceVndMonth: dto.priceVndMonth } : {}),
        },
      });

      await tx.auditLog.create({
        data: {
          tenantId: null,
          actorId: actor.sub,
          actorRole: actor.role,
          action: 'PLAN_CONFIG_UPDATED',
          entityType: 'plans',
          entityId: planId,
          oldValue: {
            maxProducts: existing.maxProducts,
            maxStaff: existing.maxStaff,
            maxVtonMonthly: existing.maxVtonMonthly,
            maxGpuSeconds: existing.maxGpuSeconds,
            maxLlmTokens: existing.maxLlmTokens,
            priceVndMonth: existing.priceVndMonth,
          },
          newValue: {
            maxProducts: next.maxProducts,
            maxStaff: next.maxStaff,
            maxVtonMonthly: next.maxVtonMonthly,
            maxGpuSeconds: next.maxGpuSeconds,
            maxLlmTokens: next.maxLlmTokens,
            priceVndMonth: next.priceVndMonth,
          },
          reason: dto.reason.trim(),
        },
      });

      return next;
    });

    return {
      id: updated.id,
      code: updated.code,
      name: updated.name,
      maxProducts: updated.maxProducts,
      maxStaff: updated.maxStaff,
      maxVtonMonthly: updated.maxVtonMonthly,
      maxGpuSeconds: updated.maxGpuSeconds,
      maxLlmTokens: updated.maxLlmTokens,
      priceVndMonth: updated.priceVndMonth,
      isActive: updated.isActive,
      updatedAt: updated.updatedAt.toISOString(),
    };
  }

  async listVtonJobs(status?: string, limit = 50) {
    const safeLimit = Math.min(100, Math.max(1, limit));
    const allowedStatuses = new Set([
      'VALIDATING',
      'REJECTED',
      'CACHE_HIT',
      'QUEUED',
      'PROCESSING',
      'COMPLETED',
      'FAILED',
      'TIMEOUT',
      'CANCELLED',
    ]);
    const validStatus = status && allowedStatuses.has(status) ? status : undefined;

    const jobs = await this.runAsSuperAdmin((tx) =>
      tx.vtonJob.findMany({
        where: validStatus ? { status: validStatus as Prisma.EnumVtonJobStatusFilter<'VtonJob'> } : undefined,
        orderBy: { createdAt: 'desc' },
        take: safeLimit,
        include: {
          tenant: { select: { slug: true, name: true } },
        },
      }),
    );

    return jobs.map((j) => ({
      id: j.id,
      tenantId: j.tenantId,
      tenantSlug: j.tenant.slug,
      tenantName: j.tenant.name,
      status: j.status,
      isCacheHit: j.isCacheHit,
      quotaReserved: j.quotaReserved,
      quotaRefunded: j.quotaRefunded,
      computeMs: j.computeMs ?? 0,
      vramPeakMb: j.vramPeakMb ?? 0,
      errorReason: j.errorReason,
      createdAt: j.createdAt.toISOString(),
      updatedAt: j.updatedAt.toISOString(),
    }));
  }

  async cancelVtonJob(jobId: string, dto: CancelVtonJobDto, actor: JwtUserPayload) {
    const cleanReason = dto.reason.trim();
    if (cleanReason.length < 5) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Bắt buộc nhập lý do hủy job tối thiểu 5 ký tự',
      });
    }

    const job = await this.runAsSuperAdmin((tx) =>
      tx.vtonJob.findUnique({ where: { id: jobId } }),
    );
    if (!job) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'Không tìm thấy job VTON yêu cầu',
      });
    }

    if (job.status !== 'VALIDATING' && job.status !== 'QUEUED' && job.status !== 'PROCESSING') {
      throw new ConflictException({
        code: 'JOB_NOT_CANCELLABLE',
        message: `Không thể hủy job đang ở trạng thái ${job.status}`,
      });
    }

    return this.runAsSuperAdmin(async (tx) => {
      const shouldRefund = job.quotaReserved && !job.quotaRefunded;

      const updated = await tx.vtonJob.update({
        where: { id: jobId },
        data: {
          status: 'CANCELLED',
          quotaRefunded: shouldRefund ? true : job.quotaRefunded,
          errorReason: `Super Admin hủy: ${cleanReason}`,
        },
      });

      if (shouldRefund) {
        const sub = await tx.subscription.findFirst({
          where: { tenantId: job.tenantId },
          orderBy: { createdAt: 'desc' },
        });
        if (sub && sub.vtonUsed > 0) {
          await tx.subscription.update({
            where: { id: sub.id },
            data: { vtonUsed: sub.vtonUsed - 1 },
          });
        }
      }

      await tx.auditLog.create({
        data: {
          tenantId: job.tenantId,
          actorId: actor.sub,
          actorRole: actor.role,
          action: 'VTON_JOB_CANCELLED_BY_ADMIN',
          entityType: 'vton_jobs',
          entityId: jobId,
          oldValue: { status: job.status, quotaRefunded: job.quotaRefunded },
          newValue: { status: 'CANCELLED', quotaRefunded: updated.quotaRefunded },
          reason: cleanReason,
        },
      });

      return {
        id: updated.id,
        status: updated.status,
        quotaRefunded: updated.quotaRefunded,
      };
    });
  }

  async getTenantDetail(tenantId: string) {
    const tenant = await this.runAsSuperAdmin((tx) =>
      tx.tenant.findUnique({
        where: { id: tenantId },
        include: {
          subscriptions: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            include: { plan: true },
          },
        },
      }),
    );
    if (!tenant) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'Không tìm thấy cửa hàng yêu cầu',
      });
    }

    const [scopedStats, auditLogs] = await Promise.all([
      this.prismaTenant.runInTenant(tenantId, async (tx) => {
        const [productCount, staffCount, ownerMember] = await Promise.all([
          tx.product.count(),
          tx.tenantMember.count({ where: { role: 'STAFF', isActive: true } }),
          tx.tenantMember.findFirst({
            where: { role: 'TENANT_ADMIN' },
            include: { user: { select: { id: true, email: true, fullName: true, phone: true } } },
          }),
        ]);
        return { productCount, staffCount, ownerMember };
      }),
      this.runAsSuperAdmin((tx) =>
        tx.auditLog.findMany({
          where: { tenantId },
          orderBy: { createdAt: 'desc' },
          take: 10,
        }),
      ),
    ]);

    const sub = tenant.subscriptions[0];
    const plan = sub?.plan;
    const rawAccount = tenant.bankAccountNo ?? '';
    const maskedAccount =
      rawAccount.length > 4 ? `****${rawAccount.slice(-4)}` : rawAccount || null;

    const rawTheme =
      tenant.themeConfig && typeof tenant.themeConfig === 'object' && !Array.isArray(tenant.themeConfig)
        ? (tenant.themeConfig as Record<string, unknown>)
        : {};
    const themeConfig = {
      colorPrimary:
        typeof rawTheme.color_primary === 'string' && /^#[0-9A-Fa-f]{6}$/.test(rawTheme.color_primary)
          ? rawTheme.color_primary
          : '#18181B',
      colorAccent:
        typeof rawTheme.color_accent === 'string' && /^#[0-9A-Fa-f]{6}$/.test(rawTheme.color_accent)
          ? rawTheme.color_accent
          : '#0F766E',
      colorSurface:
        typeof rawTheme.color_surface === 'string' && /^#[0-9A-Fa-f]{6}$/.test(rawTheme.color_surface)
          ? rawTheme.color_surface
          : '#FFFFFF',
      fontFamily:
        typeof rawTheme.font_family === 'string' && rawTheme.font_family.trim().length > 0
          ? rawTheme.font_family
          : 'Be Vietnam Pro',
      heroHeadline: typeof rawTheme.hero_headline === 'string' ? rawTheme.hero_headline : '',
      bannerUrl: typeof rawTheme.banner_url === 'string' ? rawTheme.banner_url : '',
      logoUrl: typeof rawTheme.logo_url === 'string' ? rawTheme.logo_url : '',
      customCss: typeof rawTheme.custom_css === 'string' ? rawTheme.custom_css : '',
      customCssFilename:
        typeof rawTheme.custom_css_filename === 'string' ? rawTheme.custom_css_filename : '',
    };

    return {
      id: tenant.id,
      slug: tenant.slug,
      name: tenant.name,
      status: tenant.status,
      orderPrefix: tenant.orderPrefix,
      contactEmail: tenant.contactEmail,
      contactPhone: tenant.contactPhone,
      suspendedReason: tenant.suspendedReason,
      createdAt: tenant.createdAt.toISOString(),
      vietqrConfigured: Boolean(tenant.bankCode && tenant.bankAccountNo),
      bankCode: tenant.bankCode,
      maskedBankAccount: maskedAccount,
      themeConfig,
      plan: {
        code: plan?.code ?? 'FREE',
        name: plan?.name ?? DEFAULT_PLANS.FREE.name,
        maxProducts: plan?.maxProducts ?? DEFAULT_PLANS.FREE.maxProducts,
        maxStaff: plan?.maxStaff ?? DEFAULT_PLANS.FREE.maxStaff,
        maxVtonMonthly: plan?.maxVtonMonthly ?? DEFAULT_PLANS.FREE.maxVtonMonthly,
        maxGpuSeconds: plan?.maxGpuSeconds ?? DEFAULT_PLANS.FREE.maxGpuSeconds,
        maxLlmTokens: plan?.maxLlmTokens ?? DEFAULT_PLANS.FREE.maxLlmTokens,
      },
      subscription: buildSubscriptionSummary(sub),
      usage: {
        productCount: scopedStats.productCount,
        staffCount: scopedStats.staffCount,
        vtonUsed: sub?.vtonUsed ?? 0,
        gpuSecondsUsed: sub?.gpuSecondsUsed ?? 0,
        llmTokensUsed: sub?.llmTokensUsed ?? 0,
      },
      owner: scopedStats.ownerMember
        ? {
            id: scopedStats.ownerMember.user.id,
            email: scopedStats.ownerMember.user.email,
            fullName: scopedStats.ownerMember.user.fullName,
            phone: scopedStats.ownerMember.user.phone,
          }
        : null,
      recentAuditLogs: auditLogs.map((a) => ({
        id: a.id,
        action: a.action,
        actorRole: a.actorRole,
        reason: a.reason,
        createdAt: a.createdAt.toISOString(),
      })),
    };
  }

  async resetTenantOwnerPassword(
    tenantId: string,
    dto: ResetOwnerPasswordDto,
    actor: JwtUserPayload,
  ) {
    const cleanReason = dto.reason.trim();
    const tenant = await this.prismaTenant.client.tenant.findUnique({ where: { id: tenantId } });
    if (!tenant) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'Không tìm thấy cửa hàng yêu cầu',
      });
    }

    const ownerMember = await this.prismaTenant.runInTenant(tenantId, (tx) =>
      tx.tenantMember.findFirst({
        where: { role: 'TENANT_ADMIN' },
        include: { user: { select: { id: true, email: true, fullName: true } } },
      }),
    );

    if (!ownerMember) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'Không tìm thấy tài khoản chủ cửa hàng (TENANT_ADMIN)',
      });
    }

    const passwordHash = await hashPassword(dto.newPassword);

    await this.prismaTenant.runInTenant(tenantId, async (tx) => {
      await tx.user.update({
        where: { id: ownerMember.userId },
        data: { passwordHash },
      });

      // Revoke active refresh tokens so the owner signs in cleanly with the new temporary password
      await tx.refreshToken.updateMany({
        where: { userId: ownerMember.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });

      await tx.auditLog.create({
        data: {
          tenantId,
          actorId: actor.sub,
          actorRole: actor.role,
          action: 'TENANT_OWNER_PASSWORD_RESET',
          entityType: 'users',
          entityId: ownerMember.userId,
          reason: cleanReason,
        },
      });
    });

    return {
      tenantSlug: tenant.slug,
      ownerEmail: ownerMember.user.email,
      ownerName: ownerMember.user.fullName,
    };
  }

  async renewTenantSubscription(
    tenantId: string,
    dto: RenewSubscriptionDto,
    actor: JwtUserPayload,
  ) {
    const tenant = await this.prismaTenant.client.tenant.findUnique({ where: { id: tenantId } });
    if (!tenant) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'Không tìm thấy cửa hàng yêu cầu',
      });
    }

    const resetUsage = dto.resetUsage ?? true;

    return this.prismaTenant.runInTenant(tenantId, async (tx) => {
      const currentSub = await tx.subscription.findFirst({
        where: { tenantId },
        orderBy: { createdAt: 'desc' },
        include: { plan: true },
      });

      if (!currentSub) {
        throw new NotFoundException({
          code: 'NOT_FOUND',
          message: 'Cửa hàng chưa có hợp đồng thuê bao để gia hạn',
        });
      }

      const now = new Date();
      const baseDate = currentSub.periodEnd > now ? currentSub.periodEnd : now;
      const nextPeriodEnd = new Date(
        baseDate.getTime() + dto.months * 30 * 24 * 60 * 60 * 1000,
      );
      const nextStatus = currentSub.plan.code === 'PRO' ? 'SUB_ACTIVE' : currentSub.status;
      const amountVnd = currentSub.plan.priceVndMonth * dto.months;

      const updated = await tx.subscription.update({
        where: { id: currentSub.id },
        data: {
          status: nextStatus,
          periodEnd: nextPeriodEnd,
          ...(resetUsage ? { vtonUsed: 0, gpuSecondsUsed: 0, llmTokensUsed: 0 } : {}),
        },
      });

      await tx.auditLog.create({
        data: {
          tenantId,
          actorId: actor.sub,
          actorRole: actor.role,
          action: 'SUBSCRIPTION_RENEWED',
          entityType: 'subscriptions',
          entityId: currentSub.id,
          oldValue: { periodEnd: currentSub.periodEnd.toISOString(), status: currentSub.status },
          newValue: {
            periodEnd: nextPeriodEnd.toISOString(),
            status: nextStatus,
            months: dto.months,
            amountVnd,
            resetUsage,
          },
          reason: dto.reason.trim(),
        },
      });

      return {
        tenantId,
        planCode: currentSub.plan.code,
        months: dto.months,
        amountVnd,
        periodEnd: updated.periodEnd.toISOString(),
        status: updated.status,
      };
    });
  }

  async updateTenantTheme(
    tenantId: string,
    dto: UpdateTenantThemeDto,
    actor: JwtUserPayload,
  ) {
    const existing = await this.prismaTenant.client.tenant.findUnique({
      where: { id: tenantId },
    });
    if (!existing) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'Không tìm thấy cửa hàng yêu cầu',
      });
    }

    const prevTheme =
      existing.themeConfig &&
      typeof existing.themeConfig === 'object' &&
      !Array.isArray(existing.themeConfig)
        ? (existing.themeConfig as Record<string, unknown>)
        : {};

    const safeCustomCss = validateSafeCustomCss(dto.customCss);

    const mergedTheme: Prisma.InputJsonObject = {
      ...(prevTheme as Prisma.InputJsonObject),
      color_primary: dto.colorPrimary.toUpperCase(),
      color_accent: dto.colorAccent.toUpperCase(),
      color_surface: dto.colorSurface.toUpperCase(),
      font_family: dto.fontFamily ?? (typeof prevTheme.font_family === 'string' ? prevTheme.font_family : 'Be Vietnam Pro'),
      ...(dto.heroHeadline !== undefined ? { hero_headline: dto.heroHeadline.trim() } : {}),
      ...(dto.bannerUrl !== undefined ? { banner_url: dto.bannerUrl.trim() } : {}),
      ...(dto.logoUrl !== undefined ? { logo_url: dto.logoUrl.trim() } : {}),
      ...(safeCustomCss !== undefined ? { custom_css: safeCustomCss } : {}),
      ...(dto.customCssFilename !== undefined
        ? { custom_css_filename: safeCustomCss ? dto.customCssFilename.trim() : '' }
        : {}),
    };

    await this.prismaTenant.runInTenant(tenantId, async (tx) => {
      await tx.tenant.update({
        where: { id: tenantId },
        data: { themeConfig: mergedTheme },
      });

      await tx.auditLog.create({
        data: {
          tenantId,
          actorId: actor.sub,
          actorRole: actor.role,
          action: 'TENANT_THEME_UPDATED_BY_SUPPORT',
          entityType: 'tenants',
          entityId: tenantId,
          oldValue: prevTheme as Prisma.InputJsonObject,
          newValue: {
            color_primary: mergedTheme.color_primary,
            color_accent: mergedTheme.color_accent,
            color_surface: mergedTheme.color_surface,
            font_family: mergedTheme.font_family,
            custom_css_bytes: typeof mergedTheme.custom_css === 'string' ? mergedTheme.custom_css.length : 0,
            custom_css_filename: mergedTheme.custom_css_filename ?? '',
          },
          reason: dto.reason.trim(),
        },
      });
    });

    return {
      tenantId,
      slug: existing.slug,
      themeConfig: {
        colorPrimary: dto.colorPrimary.toUpperCase(),
        colorAccent: dto.colorAccent.toUpperCase(),
        colorSurface: dto.colorSurface.toUpperCase(),
        fontFamily:
          dto.fontFamily ??
          (typeof prevTheme.font_family === 'string' ? prevTheme.font_family : 'Be Vietnam Pro'),
        heroHeadline: dto.heroHeadline?.trim() ?? (typeof prevTheme.hero_headline === 'string' ? prevTheme.hero_headline : ''),
        bannerUrl: dto.bannerUrl?.trim() ?? (typeof prevTheme.banner_url === 'string' ? prevTheme.banner_url : ''),
        logoUrl: dto.logoUrl?.trim() ?? (typeof prevTheme.logo_url === 'string' ? prevTheme.logo_url : ''),
        customCss:
          safeCustomCss !== undefined
            ? safeCustomCss
            : typeof prevTheme.custom_css === 'string'
              ? prevTheme.custom_css
              : '',
        customCssFilename:
          dto.customCssFilename !== undefined
            ? safeCustomCss
              ? dto.customCssFilename.trim()
              : ''
            : typeof prevTheme.custom_css_filename === 'string'
              ? prevTheme.custom_css_filename
              : '',
      },
    };
  }
}
