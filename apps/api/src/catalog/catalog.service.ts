import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ColorFamily, GarmentCategory, Prisma } from '@prisma/client';
import { PrismaTenantService } from '../common/prisma-tenant.service.js';
import { StoreService } from '../store/store.service.js';
import type {
  CreateCategoryDto,
  CreateMerchantProductDto,
  CreateVariantInputDto,
  ListStorefrontProductsQueryDto,
  UpdateMerchantProductDto,
} from './catalog.dto.js';

export interface StorefrontVariantDto {
  id: string;
  sku: string;
  colorName: string;
  colorHex: string | null;
  size: string;
  priceVnd: number;
  onHandQty: number;
  reservedQty: number;
  availableQty: number;
}

export interface StorefrontImageDto {
  id: string;
  storagePath: string;
  isPrimary: boolean;
  isFlatlay: boolean;
  isTryonReady: boolean;
  sortOrder: number;
}

export interface StorefrontProductSummary {
  id: string;
  slug: string;
  name: string;
  category: { id: string; slug: string; name: string };
  garmentCategory: GarmentCategory;
  colorFamily: ColorFamily;
  fitType: string;
  arReady: boolean;
  minPriceVnd: number;
  maxPriceVnd: number;
  totalAvailableQty: number;
  primaryImage: string | null;
  colors: Array<{ name: string; hex: string | null }>;
  sizes: string[];
  attributes: Record<string, unknown>;
}

export interface PairedProductSuggestion {
  id: string;
  slug: string;
  name: string;
  garmentCategory: GarmentCategory;
  colorFamily: ColorFamily;
  minPriceVnd: number;
  totalAvailableQty: number;
  primaryImage: string | null;
  arReady: boolean;
  compatibilityScore: number;
  colorHex: string | null;
}

export interface StorefrontProductDetail extends StorefrontProductSummary {
  description: string;
  sizeChartJson: Record<string, unknown>;
  images: StorefrontImageDto[];
  variants: StorefrontVariantDto[];
  pairedProducts: PairedProductSuggestion[];
}

export interface StorefrontCategoryItem {
  id: string;
  slug: string;
  name: string;
  parentId: string | null;
  sortOrder: number;
}

const COMPLEMENTARY_CATEGORIES: Record<GarmentCategory, GarmentCategory[]> = {
  TOP: [GarmentCategory.BOTTOM, GarmentCategory.OTHER],
  BOTTOM: [GarmentCategory.TOP, GarmentCategory.OTHER],
  ONE_PIECE: [GarmentCategory.OTHER, GarmentCategory.TOP],
  OTHER: [GarmentCategory.TOP, GarmentCategory.BOTTOM, GarmentCategory.ONE_PIECE],
};

function computeColorHarmony(source: ColorFamily, candidate: ColorFamily): number {
  if (source === ColorFamily.NEUTRAL || candidate === ColorFamily.NEUTRAL) {
    return 0.92;
  }
  if (source === candidate) {
    return 0.88;
  }
  if (
    (source === ColorFamily.EARTH && candidate === ColorFamily.WARM) ||
    (source === ColorFamily.WARM && candidate === ColorFamily.EARTH) ||
    (source === ColorFamily.COOL && candidate === ColorFamily.PASTEL) ||
    (source === ColorFamily.PASTEL && candidate === ColorFamily.COOL)
  ) {
    return 0.85;
  }
  return 0.78;
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

@Injectable()
export class CatalogService {
  constructor(
    private readonly prismaTenant: PrismaTenantService,
    private readonly storeService: StoreService,
  ) {}

  async listStorefrontCategories(slug: string | undefined): Promise<{
    tenantId: string;
    items: StorefrontCategoryItem[];
  }> {
    const tenant = await this.storeService.resolveActiveTenantBySlug(slug);

    const items = await this.prismaTenant.runInTenant(tenant.id, async (tx) => {
      return tx.category.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
        select: {
          id: true,
          slug: true,
          name: true,
          parentId: true,
          sortOrder: true,
        },
      });
    });

    return { tenantId: tenant.id, items };
  }

  async listStorefrontProducts(
    slug: string | undefined,
    query: ListStorefrontProductsQueryDto,
  ): Promise<{
    tenantId: string;
    page: number;
    limit: number;
    total: number;
    items: StorefrontProductSummary[];
  }> {
    const tenant = await this.storeService.resolveActiveTenantBySlug(slug ?? query.slug);
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    return this.prismaTenant.runInTenant(tenant.id, async (tx) => {
      const where: Prisma.ProductWhereInput = {
        status: 'ACTIVE',
      };

      if (query.category) {
        where.category = { slug: query.category, isActive: true };
      }
      if (query.colorFamily) {
        where.colorFamily = query.colorFamily;
      }
      if (query.garmentCategory) {
        where.garmentCategory = query.garmentCategory;
      }
      if (query.arReady === true) {
        where.isTryonReady = true;
        where.garmentCategory = GarmentCategory.TOP;
      }
      if (query.q && query.q.trim().length > 0) {
        const keyword = query.q.trim();
        where.OR = [
          { name: { contains: keyword, mode: 'insensitive' } },
          { description: { contains: keyword, mode: 'insensitive' } },
        ];
      }

      const [total, products] = await Promise.all([
        tx.product.count({ where }),
        tx.product.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          skip: (page - 1) * limit,
          take: limit,
          include: {
            category: { select: { id: true, slug: true, name: true } },
            images: {
              orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
              take: 1,
            },
            variants: {
              where: { isActive: true },
              orderBy: { priceVnd: 'asc' },
            },
          },
        }),
      ]);

      const mapped = products.map((product) => {
        const prices = product.variants.map((v) => v.priceVnd);
        const minPriceVnd = prices.length > 0 ? Math.min(...prices) : 0;
        const maxPriceVnd = prices.length > 0 ? Math.max(...prices) : 0;
        const totalAvailableQty = product.variants.reduce(
          (sum, v) => sum + Math.max(0, v.onHandQty - v.reservedQty),
          0,
        );

        const colorMap = new Map<string, string | null>();
        const sizeSet = new Set<string>();
        for (const variant of product.variants) {
          if (!colorMap.has(variant.colorName)) {
            colorMap.set(variant.colorName, variant.colorHex);
          }
          sizeSet.add(variant.size);
        }

        return {
          id: product.id,
          slug: product.slug,
          name: product.name,
          category: product.category,
          garmentCategory: product.garmentCategory,
          colorFamily: product.colorFamily,
          fitType: product.fitType,
          arReady: product.isTryonReady && product.garmentCategory === GarmentCategory.TOP,
          minPriceVnd,
          maxPriceVnd,
          totalAvailableQty,
          primaryImage: product.images[0]?.storagePath ?? null,
          colors: Array.from(colorMap.entries()).map(([name, hex]) => ({ name, hex })),
          sizes: Array.from(sizeSet),
          attributes: asRecord(product.attributes),
        } satisfies StorefrontProductSummary;
      });

      if (query.sort === 'price_asc') {
        mapped.sort((a, b) => a.minPriceVnd - b.minPriceVnd);
      } else if (query.sort === 'price_desc') {
        mapped.sort((a, b) => b.minPriceVnd - a.minPriceVnd);
      }

      return {
        tenantId: tenant.id,
        page,
        limit,
        total,
        items: mapped,
      };
    });
  }

  async getStorefrontProductDetail(
    tenantSlug: string | undefined,
    productSlug: string,
  ): Promise<{ tenantId: string; product: StorefrontProductDetail }> {
    const tenant = await this.storeService.resolveActiveTenantBySlug(tenantSlug);

    return this.prismaTenant.runInTenant(tenant.id, async (tx) => {
      const product = await tx.product.findFirst({
        where: {
          slug: productSlug,
          status: 'ACTIVE',
        },
        include: {
          category: { select: { id: true, slug: true, name: true } },
          images: {
            orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
          },
          variants: {
            where: { isActive: true },
            orderBy: [{ priceVnd: 'asc' }, { size: 'asc' }],
          },
        },
      });

      if (!product) {
        throw new NotFoundException({
          code: 'NOT_FOUND',
          message: `Không tìm thấy sản phẩm "${productSlug}" trong cửa hàng hiện tại.`,
        });
      }

      const variants: StorefrontVariantDto[] = product.variants.map((v) => ({
        id: v.id,
        sku: v.sku,
        colorName: v.colorName,
        colorHex: v.colorHex,
        size: v.size,
        priceVnd: v.priceVnd,
        onHandQty: v.onHandQty,
        reservedQty: v.reservedQty,
        availableQty: Math.max(0, v.onHandQty - v.reservedQty),
      }));

      const prices = variants.map((v) => v.priceVnd);
      const minPriceVnd = prices.length > 0 ? Math.min(...prices) : 0;
      const maxPriceVnd = prices.length > 0 ? Math.max(...prices) : 0;
      const totalAvailableQty = variants.reduce((sum, v) => sum + v.availableQty, 0);

      const colorMap = new Map<string, string | null>();
      const sizeSet = new Set<string>();
      for (const variant of variants) {
        if (!colorMap.has(variant.colorName)) {
          colorMap.set(variant.colorName, variant.colorHex);
        }
        sizeSet.add(variant.size);
      }

      const complementary = COMPLEMENTARY_CATEGORIES[product.garmentCategory] ?? [];
      const candidatePaired = await tx.product.findMany({
        where: {
          id: { not: product.id },
          status: 'ACTIVE',
          garmentCategory: { in: complementary },
        },
        include: {
          images: {
            orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
            take: 1,
          },
          variants: {
            where: { isActive: true },
          },
        },
        take: 12,
      });

      const pairedProducts: PairedProductSuggestion[] = candidatePaired
        .map((candidate) => {
          const candidateAvail = candidate.variants.reduce(
            (sum, v) => sum + Math.max(0, v.onHandQty - v.reservedQty),
            0,
          );
          const candidatePrices = candidate.variants.map((v) => v.priceVnd);
          const colorScore = computeColorHarmony(product.colorFamily, candidate.colorFamily);
          const categoryBoost = candidate.garmentCategory === complementary[0] ? 0.04 : 0;
          const compatibilityScore = Number(Math.min(0.99, colorScore + categoryBoost).toFixed(2));

          return {
            id: candidate.id,
            slug: candidate.slug,
            name: candidate.name,
            garmentCategory: candidate.garmentCategory,
            colorFamily: candidate.colorFamily,
            minPriceVnd: candidatePrices.length > 0 ? Math.min(...candidatePrices) : 0,
            totalAvailableQty: candidateAvail,
            primaryImage: candidate.images[0]?.storagePath ?? null,
            arReady: candidate.isTryonReady && candidate.garmentCategory === GarmentCategory.TOP,
            compatibilityScore,
            colorHex: candidate.variants[0]?.colorHex ?? null,
          };
        })
        .filter((item) => item.totalAvailableQty > 0)
        .sort((a, b) => b.compatibilityScore - a.compatibilityScore)
        .slice(0, 4);

      return {
        tenantId: tenant.id,
        product: {
          id: product.id,
          slug: product.slug,
          name: product.name,
          description: product.description,
          category: product.category,
          garmentCategory: product.garmentCategory,
          colorFamily: product.colorFamily,
          fitType: product.fitType,
          arReady: product.isTryonReady && product.garmentCategory === GarmentCategory.TOP,
          minPriceVnd,
          maxPriceVnd,
          totalAvailableQty,
          primaryImage: product.images[0]?.storagePath ?? null,
          colors: Array.from(colorMap.entries()).map(([name, hex]) => ({ name, hex })),
          sizes: Array.from(sizeSet),
          attributes: asRecord(product.attributes),
          sizeChartJson: asRecord(product.sizeChartJson),
          images: product.images.map((img) => ({
            id: img.id,
            storagePath: img.storagePath,
            isPrimary: img.isPrimary,
            isFlatlay: img.isFlatlay,
            isTryonReady: img.isTryonReady,
            sortOrder: img.sortOrder,
          })),
          variants,
          pairedProducts,
        },
      };
    });
  }

  async listMerchantCategories(tenantId: string): Promise<StorefrontCategoryItem[]> {
    return this.prismaTenant.runInTenant(tenantId, async (tx) => {
      return tx.category.findMany({
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
        select: {
          id: true,
          slug: true,
          name: true,
          parentId: true,
          sortOrder: true,
        },
      });
    });
  }

  async createMerchantCategory(
    tenantId: string,
    dto: CreateCategoryDto,
  ): Promise<StorefrontCategoryItem> {
    return this.prismaTenant.runInTenant(tenantId, async (tx) => {
      if (dto.parentId) {
        const parent = await tx.category.findUnique({
          where: { id: dto.parentId },
          select: { id: true, parentId: true },
        });
        if (!parent) {
          throw new NotFoundException({
            code: 'NOT_FOUND',
            message: 'Danh mục cha không tồn tại trong cửa hàng này.',
          });
        }
        if (parent.parentId !== null) {
          throw new BadRequestException({
            code: 'VALIDATION_ERROR',
            message: 'Hệ thống chỉ hỗ trợ danh mục tối đa 2 cấp (UC-11).',
          });
        }
      }

      const duplicate = await tx.category.findUnique({
        where: { tenantId_slug: { tenantId, slug: dto.slug } },
        select: { id: true },
      });
      if (duplicate) {
        throw new ConflictException({
          code: 'SLUG_CONFLICT',
          message: `Slug danh mục "${dto.slug}" đã tồn tại.`,
        });
      }

      return tx.category.create({
        data: {
          tenantId,
          name: dto.name,
          slug: dto.slug,
          parentId: dto.parentId ?? null,
          sortOrder: dto.sortOrder ?? 0,
        },
        select: {
          id: true,
          slug: true,
          name: true,
          parentId: true,
          sortOrder: true,
        },
      });
    });
  }

  async listMerchantProducts(tenantId: string) {
    return this.prismaTenant.runInTenant(tenantId, async (tx) => {
      return tx.product.findMany({
        orderBy: { updatedAt: 'desc' },
        include: {
          category: { select: { id: true, slug: true, name: true } },
          variants: { orderBy: { createdAt: 'asc' } },
          images: { orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }] },
        },
      });
    });
  }

  async createMerchantProduct(tenantId: string, dto: CreateMerchantProductDto) {
    return this.prismaTenant.runInTenant(tenantId, async (tx) => {
      const category = await tx.category.findUnique({
        where: { id: dto.categoryId },
        select: { id: true },
      });
      if (!category) {
        throw new NotFoundException({
          code: 'NOT_FOUND',
          message: 'Danh mục không tồn tại trong cửa hàng hiện tại.',
        });
      }

      const existingSlug = await tx.product.findUnique({
        where: { tenantId_slug: { tenantId, slug: dto.slug } },
        select: { id: true },
      });
      if (existingSlug) {
        throw new ConflictException({
          code: 'SLUG_CONFLICT',
          message: `Slug sản phẩm "${dto.slug}" đã tồn tại.`,
        });
      }

      return tx.product.create({
        data: {
          tenantId,
          categoryId: dto.categoryId,
          name: dto.name,
          slug: dto.slug,
          description: dto.description ?? '',
          garmentCategory: dto.garmentCategory ?? GarmentCategory.TOP,
          colorFamily: dto.colorFamily ?? ColorFamily.NEUTRAL,
          fitType: dto.fitType ?? 'REGULAR',
          status: dto.status ?? 'DRAFT',
          attributes: (dto.attributes ?? {}) as Prisma.InputJsonValue,
          sizeChartJson: (dto.sizeChartJson ?? {}) as Prisma.InputJsonValue,
          variants: dto.variants?.length
            ? {
                create: dto.variants.map((variant) => ({
                  tenantId,
                  sku: variant.sku,
                  colorName: variant.colorName,
                  colorHex: variant.colorHex ?? null,
                  size: variant.size,
                  priceVnd: variant.priceVnd,
                  onHandQty: variant.onHandQty ?? 0,
                  lowStockThreshold: variant.lowStockThreshold ?? 5,
                })),
              }
            : undefined,
        },
        include: {
          category: { select: { id: true, slug: true, name: true } },
          variants: true,
        },
      });
    });
  }

  async updateMerchantProduct(
    tenantId: string,
    productId: string,
    dto: UpdateMerchantProductDto,
  ) {
    return this.prismaTenant.runInTenant(tenantId, async (tx) => {
      const existing = await tx.product.findUnique({
        where: { id: productId },
        select: { id: true },
      });
      if (!existing) {
        throw new NotFoundException({
          code: 'NOT_FOUND',
          message: 'Không tìm thấy sản phẩm cần cập nhật.',
        });
      }

      return tx.product.update({
        where: { id: productId },
        data: {
          ...(dto.categoryId !== undefined ? { categoryId: dto.categoryId } : {}),
          ...(dto.name !== undefined ? { name: dto.name } : {}),
          ...(dto.description !== undefined ? { description: dto.description } : {}),
          ...(dto.garmentCategory !== undefined ? { garmentCategory: dto.garmentCategory } : {}),
          ...(dto.colorFamily !== undefined ? { colorFamily: dto.colorFamily } : {}),
          ...(dto.fitType !== undefined ? { fitType: dto.fitType } : {}),
          ...(dto.status !== undefined ? { status: dto.status } : {}),
          ...(dto.attributes !== undefined
            ? { attributes: dto.attributes as Prisma.InputJsonValue }
            : {}),
          ...(dto.sizeChartJson !== undefined
            ? { sizeChartJson: dto.sizeChartJson as Prisma.InputJsonValue }
            : {}),
        },
        include: {
          category: { select: { id: true, slug: true, name: true } },
          variants: true,
        },
      });
    });
  }

  async addProductVariant(
    tenantId: string,
    productId: string,
    dto: CreateVariantInputDto,
  ) {
    return this.prismaTenant.runInTenant(tenantId, async (tx) => {
      const product = await tx.product.findUnique({
        where: { id: productId },
        select: { id: true },
      });
      if (!product) {
        throw new NotFoundException({
          code: 'NOT_FOUND',
          message: 'Không tìm thấy sản phẩm cha để thêm SKU.',
        });
      }

      const duplicateSku = await tx.productVariant.findUnique({
        where: { tenantId_sku: { tenantId, sku: dto.sku } },
        select: { id: true },
      });
      if (duplicateSku) {
        throw new ConflictException({
          code: 'SLUG_CONFLICT',
          message: `Mã SKU "${dto.sku}" đã tồn tại trong cửa hàng này.`,
        });
      }

      return tx.productVariant.create({
        data: {
          tenantId,
          productId,
          sku: dto.sku,
          colorName: dto.colorName,
          colorHex: dto.colorHex ?? null,
          size: dto.size,
          priceVnd: dto.priceVnd,
          onHandQty: dto.onHandQty ?? 0,
          lowStockThreshold: dto.lowStockThreshold ?? 5,
        },
      });
    });
  }
}
