import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ColorFamily, GarmentCategory } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import type { PrismaTenantService } from '../common/prisma-tenant.service.js';
import type { StoreService } from '../store/store.service.js';
import { CatalogService } from './catalog.service.js';

describe('CatalogService', () => {
  const tenantId = 'aaaaaaaa-0000-0000-0000-000000000001';

  const makeStoreService = (): StoreService =>
    ({
      resolveActiveTenantBySlug: vi.fn().mockResolvedValue({
        id: tenantId,
        slug: 'urban-basic',
        name: 'Urban Basic',
        themeConfig: {},
        contactPhone: null,
        contactEmail: null,
      }),
    }) as unknown as StoreService;

  it('sets arReady=true only when isTryonReady=true AND garmentCategory=TOP', async () => {
    const fakeProducts = [
      {
        id: '50000000-0000-0000-0000-000000000001',
        slug: 'ao-so-mi-linen-trang',
        name: 'Áo sơ mi Linen Trắng Ngà',
        garmentCategory: GarmentCategory.TOP,
        colorFamily: ColorFamily.NEUTRAL,
        fitType: 'REGULAR',
        isTryonReady: true,
        attributes: {},
        category: { id: '40000000-0000-0000-0000-000000000001', slug: 'ao-cong-so', name: 'Áo công sở' },
        images: [{ storagePath: '/tenants/urban-basic/products/ub_sm_01.webp' }],
        variants: [{ colorName: 'Trắng ngà', colorHex: '#F5F2EB', size: 'M', priceVnd: 389000, onHandQty: 12, reservedQty: 2 }],
      },
      {
        id: '50000000-0000-0000-0000-000000000002',
        slug: 'quan-tay-ong-dung-be',
        name: 'Quần tây ống đứng màu Be',
        garmentCategory: GarmentCategory.BOTTOM,
        colorFamily: ColorFamily.EARTH,
        fitType: 'REGULAR',
        isTryonReady: true,
        attributes: {},
        category: { id: '40000000-0000-0000-0000-000000000002', slug: 'quan-chan-vay', name: 'Quần & Chân váy' },
        images: [{ storagePath: '/tenants/urban-basic/products/ub_qt_01.webp' }],
        variants: [{ colorName: 'Be', colorHex: '#D6C4A8', size: 'L', priceVnd: 450000, onHandQty: 10, reservedQty: 0 }],
      },
    ];

    const runInTenant = vi.fn(async (_tid: string, fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        product: {
          count: vi.fn().mockResolvedValue(2),
          findMany: vi.fn().mockResolvedValue(fakeProducts),
        },
      }),
    );

    const prismaTenant = { runInTenant } as unknown as PrismaTenantService;
    const service = new CatalogService(prismaTenant, makeStoreService());

    const result = await service.listStorefrontProducts('urban-basic', {});

    expect(runInTenant).toHaveBeenCalledWith(tenantId, expect.any(Function));
    expect(result.items).toHaveLength(2);
    expect(result.items[0]?.arReady).toBe(true);
    expect(result.items[0]?.totalAvailableQty).toBe(10);
    expect(result.items[1]?.arReady).toBe(false);
  });

  it('returns PDP with size chart and excludes out-of-stock paired suggestions', async () => {
    const product = {
      id: '50000000-0000-0000-0000-000000000001',
      slug: 'ao-so-mi-linen-trang',
      name: 'Áo sơ mi Linen Trắng Ngà',
      description: 'Chất liệu linen pha cotton thoáng mát.',
      garmentCategory: GarmentCategory.TOP,
      colorFamily: ColorFamily.NEUTRAL,
      fitType: 'REGULAR',
      isTryonReady: true,
      attributes: { material: ['linen', 'cotton'] },
      sizeChartJson: { M: { h: [162, 170], w: [52, 61] } },
      category: { id: '40000000-0000-0000-0000-000000000001', slug: 'ao-cong-so', name: 'Áo công sở' },
      images: [
        {
          id: 'img-1',
          storagePath: '/tenants/urban-basic/products/ub_sm_01.webp',
          isPrimary: true,
          isFlatlay: true,
          isTryonReady: true,
          sortOrder: 0,
        },
      ],
      variants: [
        {
          id: '60000000-0000-0000-0000-000000000001',
          sku: 'UB-SM-TRANG-M',
          colorName: 'Trắng ngà',
          colorHex: '#F5F2EB',
          size: 'M',
          priceVnd: 389000,
          onHandQty: 12,
          reservedQty: 2,
        },
      ],
    };

    const pairedCandidates = [
      {
        id: '50000000-0000-0000-0000-000000000002',
        slug: 'quan-tay-ong-dung-be',
        name: 'Quần tây ống đứng màu Be',
        garmentCategory: GarmentCategory.BOTTOM,
        colorFamily: ColorFamily.EARTH,
        isTryonReady: true,
        images: [{ storagePath: '/tenants/urban-basic/products/ub_qt_01.webp' }],
        variants: [{ priceVnd: 450000, onHandQty: 10, reservedQty: 0, colorHex: '#D6C4A8' }],
      },
      {
        id: '50000000-0000-0000-0000-000000000099',
        slug: 'quan-het-hang',
        name: 'Quần hết hàng',
        garmentCategory: GarmentCategory.BOTTOM,
        colorFamily: ColorFamily.NEUTRAL,
        isTryonReady: false,
        images: [],
        variants: [{ priceVnd: 400000, onHandQty: 2, reservedQty: 2, colorHex: '#000000' }],
      },
    ];

    const runInTenant = vi.fn(async (_tid: string, fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        product: {
          findFirst: vi.fn().mockResolvedValue(product),
          findMany: vi.fn().mockResolvedValue(pairedCandidates),
        },
      }),
    );

    const service = new CatalogService(
      { runInTenant } as unknown as PrismaTenantService,
      makeStoreService(),
    );

    const res = await service.getStorefrontProductDetail('urban-basic', 'ao-so-mi-linen-trang');
    expect(res.product.variants[0]?.availableQty).toBe(10);
    expect(res.product.pairedProducts).toHaveLength(1);
    expect(res.product.pairedProducts[0]?.slug).toBe('quan-tay-ong-dung-be');
  });

  it('throws 404 NOT_FOUND when product slug does not exist in tenant', async () => {
    const runInTenant = vi.fn(async (_tid: string, fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        product: { findFirst: vi.fn().mockResolvedValue(null) },
      }),
    );

    const service = new CatalogService(
      { runInTenant } as unknown as PrismaTenantService,
      makeStoreService(),
    );

    await expect(
      service.getStorefrontProductDetail('urban-basic', 'hoodie-ni-bong-den'),
    ).rejects.toThrow(NotFoundException);
  });

  it('rejects creating a 3rd-level nested category (UC-11 max 2 levels)', async () => {
    const runInTenant = vi.fn(async (_tid: string, fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        category: {
          findUnique: vi.fn().mockResolvedValue({
            id: '40000000-0000-0000-0000-000000000010',
            parentId: '40000000-0000-0000-0000-000000000001',
          }),
        },
      }),
    );

    const service = new CatalogService(
      { runInTenant } as unknown as PrismaTenantService,
      makeStoreService(),
    );

    await expect(
      service.createMerchantCategory(tenantId, {
        name: 'Cấp 3 không hợp lệ',
        slug: 'cap-3',
        parentId: '40000000-0000-0000-0000-000000000010',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('hard-deletes unreferenced product and archives product already linked to orders', async () => {
    const productDelete = vi.fn().mockResolvedValue({ id: 'p-free' });
    const productUpdate = vi.fn().mockResolvedValue({ id: 'p-used', status: 'DISCONTINUED' });
    const variantUpdateMany = vi.fn().mockResolvedValue({ count: 1 });

    const runInTenantFree = vi.fn(async (_tid: string, fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        product: {
          findUnique: vi.fn().mockResolvedValue({ id: 'p-free', name: 'Áo mới', variants: [{ id: 'v-1' }] }),
          delete: productDelete,
        },
        orderItem: { count: vi.fn().mockResolvedValue(0) },
        stockReservation: { count: vi.fn().mockResolvedValue(0) },
        inventoryTransaction: { count: vi.fn().mockResolvedValue(0) },
        exchangeRequest: { count: vi.fn().mockResolvedValue(0) },
      }),
    );

    const serviceFree = new CatalogService(
      { runInTenant: runInTenantFree } as unknown as PrismaTenantService,
      makeStoreService(),
    );
    const freeRes = await serviceFree.deleteMerchantProduct(tenantId, 'p-free');
    expect(freeRes.mode).toBe('DELETED');
    expect(productDelete).toHaveBeenCalledWith({ where: { id: 'p-free' } });

    const runInTenantUsed = vi.fn(async (_tid: string, fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        product: {
          findUnique: vi.fn().mockResolvedValue({ id: 'p-used', name: 'Áo đã bán', variants: [{ id: 'v-2' }] }),
          update: productUpdate,
        },
        productVariant: { updateMany: variantUpdateMany },
        orderItem: { count: vi.fn().mockResolvedValue(2) },
        stockReservation: { count: vi.fn().mockResolvedValue(0) },
        inventoryTransaction: { count: vi.fn().mockResolvedValue(0) },
        exchangeRequest: { count: vi.fn().mockResolvedValue(0) },
      }),
    );

    const serviceUsed = new CatalogService(
      { runInTenant: runInTenantUsed } as unknown as PrismaTenantService,
      makeStoreService(),
    );
    const usedRes = await serviceUsed.deleteMerchantProduct(tenantId, 'p-used');
    expect(usedRes.mode).toBe('ARCHIVED');
    expect(productUpdate).toHaveBeenCalledTimes(1);
    expect(variantUpdateMany).toHaveBeenCalledTimes(1);
  });

  it('auto-generates unique product slug with numeric suffix when slug is omitted', async () => {
    const findUnique = vi
      .fn()
      .mockResolvedValueOnce({ id: 'existing-1' })
      .mockResolvedValueOnce(null);
    const productCreate = vi.fn().mockImplementation(async ({ data }: { data: { slug: string } }) => ({
      id: 'new-prod-id',
      slug: data.slug,
      name: 'Mũ len con chó',
      category: { id: 'cat-1', slug: 'phu-kien', name: 'Phụ kiện' },
      variants: [],
      images: [],
    }));

    const runInTenant = vi.fn(async (_tid: string, fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        category: { findUnique: vi.fn().mockResolvedValue({ id: 'cat-1' }) },
        tenant: { findUnique: vi.fn().mockResolvedValue({ orderPrefix: 'UB-' }) },
        product: { findUnique, create: productCreate },
        productVariant: { findUnique: vi.fn().mockResolvedValue(null) },
      }),
    );

    const service = new CatalogService(
      { runInTenant } as unknown as PrismaTenantService,
      makeStoreService(),
    );

    const created = await service.createMerchantProduct(tenantId, {
      categoryId: '40000000-0000-0000-0000-000000000001',
      name: 'Mũ len con chó',
      variants: [
        { colorName: 'Trắng', size: 'M', priceVnd: 199000, onHandQty: 10 },
        { colorName: 'Trắng', size: 'L', priceVnd: 199000, onHandQty: 8 },
      ],
    });

    expect(created.slug).toBe('mu-len-con-cho-2');
    expect(productCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          slug: 'mu-len-con-cho-2',
          variants: {
            create: expect.arrayContaining([
              expect.objectContaining({ sku: 'UB-MLCC-TRANG-M' }),
              expect.objectContaining({ sku: 'UB-MLCC-TRANG-L' }),
            ]),
          },
        }),
      }),
    );
  });
});
