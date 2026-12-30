import {
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { KnowledgeDocStatus, OrderStatus, Prisma, UserEventType } from '@prisma/client';
import { PrismaTenantService } from '../common/prisma-tenant.service.js';
import type {
  UpdateMerchantSettingsDto,
  UpdateStaffMemberDto,
  UploadKnowledgeDocDto,
} from './merchant-dashboard.dto.js';

@Injectable()
export class MerchantDashboardService {
  constructor(private readonly prismaTenant: PrismaTenantService) {}

  async getOverview(tenantId: string) {
    return this.prismaTenant.runInTenant(tenantId, async (tx) => {
      const [tenant, subscription, orders, events, productCount, lowStockVariants] =
        await Promise.all([
          tx.tenant.findUnique({
            where: { id: tenantId },
            select: {
              id: true,
              slug: true,
              name: true,
              status: true,
              orderPrefix: true,
              themeConfig: true,
            },
          }),
          tx.subscription.findFirst({
            where: { tenantId },
            orderBy: { createdAt: 'desc' },
            include: { plan: true },
          }),
          tx.order.findMany({
            orderBy: { createdAt: 'desc' },
            include: { items: true },
            take: 100,
          }),
          tx.userEvent.groupBy({
            by: ['eventType'],
            _count: { _all: true },
          }),
          tx.product.count(),
          tx.productVariant.findMany({
            where: { isActive: true },
            select: {
              id: true,
              sku: true,
              size: true,
              onHandQty: true,
              reservedQty: true,
              lowStockThreshold: true,
              product: { select: { name: true } },
            },
          }),
        ]);

      if (!tenant) {
        throw new NotFoundException({
          code: 'NOT_FOUND',
          message: 'Không tìm thấy cửa hàng hiện tại.',
        });
      }

      const paidStatuses = new Set<OrderStatus>([
        OrderStatus.PAID,
        OrderStatus.PACKING,
        OrderStatus.SHIPPING,
        OrderStatus.COMPLETED,
      ]);
      const paidOrders = orders.filter((o) => paidStatuses.has(o.status));
      const revenueVnd = paidOrders.reduce((sum, o) => sum + o.totalVnd, 0);
      const completedOrders = orders.filter((o) => o.status === OrderStatus.COMPLETED).length;
      const pendingOrders = orders.filter((o) => o.status === OrderStatus.PENDING).length;
      const pendingFulfillmentCount = orders.filter(
        (o) => o.status === OrderStatus.PAID || o.status === OrderStatus.PACKING,
      ).length;

      const eventCounts = new Map<UserEventType, number>();
      for (const row of events) {
        eventCounts.set(row.eventType, row._count._all);
      }

      const views = eventCounts.get(UserEventType.VIEW_PRODUCT) ?? 0;
      const chatStylist = eventCounts.get(UserEventType.ASK_AI) ?? 0;
      const tryonEvents =
        (eventCounts.get(UserEventType.AR_TRYON) ?? 0) +
        (eventCounts.get(UserEventType.AI_TRYON) ?? 0);
      const addToCart = eventCounts.get(UserEventType.ADD_TO_CART) ?? 0;
      const purchases = eventCounts.get(UserEventType.PURCHASE) ?? paidOrders.length;

      const maxVton = subscription?.plan.maxVtonMonthly ?? 20;
      const vtonUsed = subscription?.vtonUsed ?? 0;
      const vtonPct = maxVton > 0 ? Math.min(100, Math.round((vtonUsed / maxVton) * 100)) : 0;

      const maxLlmTokens = subscription?.plan.maxLlmTokens ?? 100000;
      const llmUsed = subscription?.llmTokensUsed ?? 0;
      const llmPct =
        maxLlmTokens > 0 ? Math.min(100, Math.round((llmUsed / maxLlmTokens) * 100)) : 0;

      const lowStockItems = lowStockVariants
        .map((v) => ({
          variantId: v.id,
          sku: v.sku,
          productName: v.product.name,
          size: v.size,
          availableQty: Math.max(0, v.onHandQty - v.reservedQty),
          lowStockThreshold: v.lowStockThreshold,
        }))
        .filter((v) => v.availableQty <= v.lowStockThreshold)
        .sort((a, b) => a.availableQty - b.availableQty);

      const nowMs = Date.now();
      const weekMs = 7 * 24 * 60 * 60 * 1000;
      const weeklySeries = [0, 1, 2, 3].map((idx) => {
        const weeksAgo = 3 - idx;
        const start = nowMs - (weeksAgo + 1) * weekMs;
        const end = nowMs - weeksAgo * weekMs;
        const bucketOrders = paidOrders.filter((o) => {
          const t = o.createdAt.getTime();
          return t >= start && t <= end;
        });
        return {
          label: `Tuần ${idx + 1}`,
          revenueVnd: bucketOrders.reduce((sum, o) => sum + o.totalVnd, 0),
          orderCount: bucketOrders.length,
        };
      });

      return {
        tenant,
        plan: {
          code: subscription?.plan.code ?? 'FREE',
          name: subscription?.plan.name ?? 'Gói Miễn phí',
          status: subscription?.status ?? 'FREE',
        },
        kpi: {
          revenueVnd,
          totalOrders: orders.length,
          paidOrders: paidOrders.length,
          completedOrders,
          pendingOrders,
          pendingFulfillmentCount,
          productCount,
          lowStockCount: lowStockItems.length,
          aiTryonConversionPct:
            tryonEvents > 0 ? Number(((purchases / tryonEvents) * 100).toFixed(1)) : 0,
        },
        quota: {
          vtonUsed,
          maxVtonMonthly: maxVton,
          vtonPct,
          llmTokensUsed: llmUsed,
          maxLlmTokens,
          llmPct,
          alertLevel:
            vtonPct >= 100 || llmPct >= 100
              ? 'CRITICAL_100'
              : vtonPct >= 80 || llmPct >= 80
                ? 'WARN_80'
                : 'NORMAL',
        },
        funnel: {
          views,
          chatStylist,
          tryon: tryonEvents,
          addToCart,
          purchases,
        },
        weeklySeries,
        lowStockItems: lowStockItems.slice(0, 6),
        recentOrders: orders.slice(0, 8).map((o) => ({
          id: o.id,
          orderCode: o.orderCode,
          shippingName: o.shippingName,
          itemSummary: o.items.map((i) => `${i.productName} (${i.size})`).join(', '),
          totalVnd: o.totalVnd,
          status: o.status,
          createdAt: o.createdAt.toISOString(),
        })),
      };
    });
  }

  async getInsights(tenantId: string) {
    return this.prismaTenant.runInTenant(tenantId, async (tx) => {
      const [clusters, insights, scores] = await Promise.all([
        tx.styleCluster.findMany({ orderBy: { clusterIndex: 'asc' } }),
        tx.merchantAiInsight.findMany({
          orderBy: { createdAt: 'desc' },
          include: {
            product: { select: { id: true, slug: true, name: true } },
          },
          take: 20,
        }),
        tx.productInterestScore.findMany({
          orderBy: { interestScore: 'desc' },
          include: {
            product: { select: { id: true, slug: true, name: true } },
          },
          take: 20,
        }),
      ]);

      return {
        clusters,
        insights,
        interestScores: scores,
        methodology: {
          halfLifeDays: 7,
          kRange: [2, 6],
          conversionGapThreshold: 0.1,
          minTryonAndCartSamples: 10,
        },
      };
    });
  }

  async getSettings(tenantId: string) {
    return this.prismaTenant.runInTenant(tenantId, async (tx) => {
      const [tenant, docs] = await Promise.all([
        tx.tenant.findUnique({
          where: { id: tenantId },
          select: {
            id: true,
            slug: true,
            name: true,
            status: true,
            orderPrefix: true,
            themeConfig: true,
            bankCode: true,
            bankAccountNo: true,
            bankAccountName: true,
            contactPhone: true,
            contactEmail: true,
          },
        }),
        tx.knowledgeDocument.findMany({
          where: { status: { not: KnowledgeDocStatus.DELETED } },
          orderBy: { createdAt: 'desc' },
        }),
      ]);

      if (!tenant) {
        throw new NotFoundException({
          code: 'NOT_FOUND',
          message: 'Không tìm thấy cửa hàng hiện tại.',
        });
      }

      return {
        tenant,
        knowledgeDocuments: docs,
      };
    });
  }

  async updateSettings(tenantId: string, dto: UpdateMerchantSettingsDto, actorId?: string) {
    return this.prismaTenant.runInTenant(tenantId, async (tx) => {
      const existing = await tx.tenant.findUnique({
        where: { id: tenantId },
        select: { id: true, name: true, themeConfig: true },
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
      const nextTheme = dto.themeConfig
        ? ({ ...currentTheme, ...dto.themeConfig } as Prisma.InputJsonValue)
        : undefined;

      const updated = await tx.tenant.update({
        where: { id: tenantId },
        data: {
          ...(dto.name !== undefined ? { name: dto.name } : {}),
          ...(nextTheme !== undefined ? { themeConfig: nextTheme } : {}),
          ...(dto.bankCode !== undefined ? { bankCode: dto.bankCode } : {}),
          ...(dto.bankAccountNo !== undefined ? { bankAccountNo: dto.bankAccountNo } : {}),
          ...(dto.bankAccountName !== undefined ? { bankAccountName: dto.bankAccountName } : {}),
          ...(dto.contactPhone !== undefined ? { contactPhone: dto.contactPhone } : {}),
          ...(dto.contactEmail !== undefined ? { contactEmail: dto.contactEmail } : {}),
        },
        select: {
          id: true,
          slug: true,
          name: true,
          themeConfig: true,
          bankCode: true,
          bankAccountNo: true,
          bankAccountName: true,
          contactPhone: true,
          contactEmail: true,
        },
      });

      await tx.auditLog.create({
        data: {
          tenantId,
          actorId: actorId ?? null,
          actorRole: 'TENANT_ADMIN',
          action: 'MERCHANT_SETTINGS_UPDATED',
          entityType: 'tenant',
          entityId: tenantId,
          oldValue: { themeConfig: existing.themeConfig } as Prisma.InputJsonValue,
          newValue: { themeConfig: updated.themeConfig } as Prisma.InputJsonValue,
        },
      });

      return updated;
    });
  }

  async uploadKnowledgeDocument(
    tenantId: string,
    dto: UploadKnowledgeDocDto,
    actorId?: string,
  ) {
    const cleanedText = dto.extractedText.trim();
    if (cleanedText.length < 30) {
      throw new UnprocessableEntityException({
        code: 'PDF_SCAN_UNSUPPORTED',
        message:
          'Tài liệu PDF dạng ảnh scan không có lớp văn bản trích xuất được (HTTP 422 PDF_SCAN_UNSUPPORTED). Vui lòng tải PDF có text hoặc file Markdown/TXT.',
      });
    }

    const chunkSize = 500;
    const overlap = 80;
    const chunks: string[] = [];
    for (let start = 0; start < cleanedText.length; start += chunkSize - overlap) {
      const slice = cleanedText.slice(start, start + chunkSize).trim();
      if (slice.length > 0) chunks.push(slice);
      if (start + chunkSize >= cleanedText.length) break;
    }

    return this.prismaTenant.runInTenant(tenantId, async (tx) => {
      const doc = await tx.knowledgeDocument.create({
        data: {
          tenantId,
          fileName: dto.fileName,
          mimeType: dto.mimeType,
          storagePath: `/tenants/${tenantId}/knowledge/${dto.fileName}`,
          pageCount: dto.pageCount ?? 1,
          chunkCount: chunks.length,
          status: KnowledgeDocStatus.READY,
          uploadedBy: actorId ?? null,
        },
      });

      if (chunks.length > 0) {
        await tx.knowledgeChunk.createMany({
          data: chunks.map((content, idx) => ({
            tenantId,
            documentId: doc.id,
            pageNumber: Math.min(dto.pageCount ?? 1, Math.floor(idx / 3) + 1),
            chunkIndex: idx,
            content,
          })),
        });
      }

      return doc;
    });
  }

  async deleteKnowledgeDocument(tenantId: string, docId: string) {
    return this.prismaTenant.runInTenant(tenantId, async (tx) => {
      const existing = await tx.knowledgeDocument.findUnique({ where: { id: docId } });
      if (!existing) {
        throw new NotFoundException({
          code: 'NOT_FOUND',
          message: 'Không tìm thấy tài liệu tri thức RAG.',
        });
      }
      return tx.knowledgeDocument.update({
        where: { id: docId },
        data: { status: KnowledgeDocStatus.DELETED },
      });
    });
  }

  async listStaffMembers(tenantId: string) {
    return this.prismaTenant.runInTenant(tenantId, async (tx) => {
      return tx.tenantMember.findMany({
        where: { role: { in: ['TENANT_ADMIN', 'STAFF'] } },
        orderBy: { joinedAt: 'asc' },
        include: {
          user: {
            select: { id: true, email: true, fullName: true, phone: true, lastLoginAt: true },
          },
        },
      });
    });
  }

  async updateStaffMember(tenantId: string, memberId: string, dto: UpdateStaffMemberDto) {
    return this.prismaTenant.runInTenant(tenantId, async (tx) => {
      const member = await tx.tenantMember.findUnique({ where: { id: memberId } });
      if (!member) {
        throw new NotFoundException({
          code: 'NOT_FOUND',
          message: 'Không tìm thấy nhân sự trong cửa hàng này.',
        });
      }

      return tx.tenantMember.update({
        where: { id: memberId },
        data: {
          ...(dto.permissions !== undefined
            ? { permissions: dto.permissions as Prisma.InputJsonValue }
            : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        },
        include: {
          user: {
            select: { id: true, email: true, fullName: true, phone: true, lastLoginAt: true },
          },
        },
      });
    });
  }
}
