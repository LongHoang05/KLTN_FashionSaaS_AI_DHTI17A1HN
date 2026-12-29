'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Plus, RefreshCcw, ShieldAlert, Sparkles } from 'lucide-react';
import {
  Badge,
  Button,
  EmptyState,
  ErrorFallbackState,
  Input,
  Modal,
  Skeleton,
} from '@/components/ui';
import { formatVnd } from '@/lib/format';
import { merchantFetch } from './dashboard-api';
import { useDashboardSession } from './dashboard-context';

interface CategoryItem {
  id: string;
  slug: string;
  name: string;
  parentId: string | null;
  sortOrder: number;
}

interface ProductImageRow {
  id: string;
  storagePath: string;
  isPrimary: boolean;
  isTryonReady: boolean;
  laplacianScore: number | null;
  brightnessYv: number | null;
  poseOk: boolean | null;
}

interface ProductVariantRow {
  id: string;
  sku: string;
  colorName: string;
  colorHex: string | null;
  size: string;
  priceVnd: number;
  onHandQty: number;
  reservedQty: number;
}

interface MerchantProductRow {
  id: string;
  slug: string;
  name: string;
  description: string;
  garmentCategory: 'TOP' | 'BOTTOM' | 'ONE_PIECE' | 'OTHER';
  colorFamily: string;
  fitType: string;
  status: string;
  isTryonReady: boolean;
  attributes: Record<string, unknown>;
  sizeChartJson: Record<string, { h?: [number, number]; w?: [number, number] }>;
  category: { id: string; slug: string; name: string };
  variants: ProductVariantRow[];
  images: ProductImageRow[];
}

const FIVE_FASHION_GROUPS = [
  { slug: 'ao', name: 'Áo', garmentCategory: 'TOP' as const, supportsTryon: true },
  { slug: 'quan-vay', name: 'Quần & Váy', garmentCategory: 'BOTTOM' as const, supportsTryon: true },
  { slug: 'giay-dep', name: 'Giày dép', garmentCategory: 'OTHER' as const, supportsTryon: false },
  { slug: 'tui-xach', name: 'Túi xách', garmentCategory: 'OTHER' as const, supportsTryon: false },
  {
    slug: 'trang-suc-dong-ho',
    name: 'Trang sức & Đồng hồ',
    garmentCategory: 'OTHER' as const,
    supportsTryon: false,
  },
];

function resolveSupportsTryon(product: MerchantProductRow): boolean {
  if (typeof product.attributes?.supports_tryon === 'boolean') {
    return product.attributes.supports_tryon;
  }
  return product.garmentCategory !== 'OTHER';
}

export function ProductsManagerView() {
  const session = useDashboardSession();
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [products, setProducts] = useState<MerchantProductRow[]>([]);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [variantOpen, setVariantOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Create Product form state
  const [prodName, setProdName] = useState('');
  const [prodSlug, setProdSlug] = useState('');
  const [prodCategoryId, setProdCategoryId] = useState('');
  const [prodGarmentCat, setProdGarmentCat] = useState<'TOP' | 'BOTTOM' | 'ONE_PIECE' | 'OTHER'>('TOP');
  const [prodSupportsTryon, setProdSupportsTryon] = useState(true);
  const [prodSku, setProdSku] = useState('');
  const [prodColor, setProdColor] = useState('Trắng ngà');
  const [prodSize, setProdSize] = useState('M');
  const [prodPrice, setProdPrice] = useState('390000');
  const [prodQty, setProdQty] = useState('10');

  // Create Category form state
  const [catName, setCatName] = useState('');
  const [catSlug, setCatSlug] = useState('');

  // Add Variant form state
  const [varSku, setVarSku] = useState('');
  const [varColor, setVarColor] = useState('Đen');
  const [varSize, setVarSize] = useState('L');
  const [varPrice, setVarPrice] = useState('420000');
  const [varQty, setVarQty] = useState('8');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [cats, prods] = await Promise.all([
        merchantFetch<CategoryItem[]>('/merchant/categories', {
          tenantId: session.tenantId,
          accessToken: session.accessToken,
        }),
        merchantFetch<MerchantProductRow[]>('/merchant/products', {
          tenantId: session.tenantId,
          accessToken: session.accessToken,
        }),
      ]);
      setCategories(cats);
      setProducts(prods);
      if (cats[0] && !prodCategoryId) setProdCategoryId(cats[0].id);
      setSelectedProductId((prev) =>
        prev && prods.some((p) => p.id === prev) ? prev : (prods[0]?.id ?? null),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải danh sách sản phẩm.');
    } finally {
      setLoading(false);
    }
  }, [session.tenantId, session.accessToken, prodCategoryId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const selectedProduct = products.find((p) => p.id === selectedProductId) ?? products[0] ?? null;
  const primaryImage = selectedProduct?.images[0] ?? null;

  async function handleCreateCategory(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      await merchantFetch('/merchant/categories', {
        tenantId: session.tenantId,
        accessToken: session.accessToken,
        method: 'POST',
        body: { name: catName.trim(), slug: catSlug.trim().toLowerCase() },
      });
      setCatName('');
      setCatSlug('');
      setCategoryOpen(false);
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Không thể tạo danh mục.');
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateProduct(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      await merchantFetch('/merchant/products', {
        tenantId: session.tenantId,
        accessToken: session.accessToken,
        method: 'POST',
        body: {
          categoryId: prodCategoryId || categories[0]?.id,
          name: prodName.trim(),
          slug: prodSlug.trim().toLowerCase(),
          garmentCategory: prodGarmentCat,
          status: 'ACTIVE',
          attributes: { supports_tryon: prodSupportsTryon },
          sizeChartJson: prodSupportsTryon
            ? {
                S: { h: [155, 164], w: [45, 53] },
                M: { h: [162, 170], w: [52, 61] },
                L: { h: [168, 176], w: [60, 70] },
                XL: { h: [174, 182], w: [69, 80] },
              }
            : {},
          variants: [
            {
              sku: prodSku.trim().toUpperCase(),
              colorName: prodColor.trim(),
              size: prodSize.trim().toUpperCase(),
              priceVnd: Number(prodPrice),
              onHandQty: Number(prodQty),
            },
          ],
        },
      });
      setProdName('');
      setProdSlug('');
      setProdSku('');
      setCreateOpen(false);
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Không thể tạo sản phẩm mới.');
    } finally {
      setSaving(false);
    }
  }

  async function handleAddVariant(event: FormEvent) {
    event.preventDefault();
    if (!selectedProduct) return;
    setSaving(true);
    setFormError(null);
    try {
      await merchantFetch(`/merchant/products/${selectedProduct.id}/variants`, {
        tenantId: session.tenantId,
        accessToken: session.accessToken,
        method: 'POST',
        body: {
          sku: varSku.trim().toUpperCase(),
          colorName: varColor.trim(),
          size: varSize.trim().toUpperCase(),
          priceVnd: Number(varPrice),
          onHandQty: Number(varQty),
        },
      });
      setVarSku('');
      setVariantOpen(false);
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Không thể thêm biến thể SKU.');
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleSupportsTryon(product: MerchantProductRow) {
    const nextValue = !resolveSupportsTryon(product);
    try {
      await merchantFetch(`/merchant/products/${product.id}`, {
        tenantId: session.tenantId,
        accessToken: session.accessToken,
        method: 'PATCH',
        body: {
          attributes: { ...(product.attributes ?? {}), supports_tryon: nextValue },
        },
      });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật cờ supports_tryon.');
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-80 w-full" />
      </div>
    );
  }

  if (error) {
    return (
      <ErrorFallbackState
        code="PRODUCTS_LOAD_FAILED"
        title="Không thể tải danh mục sản phẩm"
        description={error}
        action={
          <Button variant="outline" size="sm" onClick={() => void loadData()}>
            <RefreshCcw className="h-4 w-4" />
            <span>Thử lại</span>
          </Button>
        }
      />
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      {/* Main Product & SKU Table */}
      <div className="flex min-w-0 flex-col gap-6 xl:col-span-8">
        <header className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              Quản lý Sản phẩm &amp; Ảnh Thử đồ AI
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              5 nhóm danh mục thời trang · Cờ `supports_tryon` &amp; kiểm định OpenCV / MediaPipe
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" onClick={() => setCategoryOpen(true)}>
              + Danh mục
            </Button>
            <Button variant="primary" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              <span>Tạo sản phẩm mới</span>
            </Button>
          </div>
        </header>

        {/* 5-Category Multi-Industry Reference Bar */}
        <div className="flex flex-wrap items-center gap-2">
          {FIVE_FASHION_GROUPS.map((group) => (
            <span
              key={group.slug}
              className="inline-flex items-center gap-1.5 rounded-[4px] border border-border bg-surface-subtle px-2.5 py-1 text-xs text-foreground"
            >
              <span>{group.name}</span>
              <span
                className={`font-mono text-[11px] ${
                  group.supportsTryon ? 'text-accent' : 'text-muted-foreground'
                }`}
              >
                {group.supportsTryon ? 'tryon=true' : 'tryon=false'}
              </span>
            </span>
          ))}
        </div>

        {/* Product Table */}
        {products.length === 0 ? (
          <EmptyState
            title="Cửa hàng chưa có sản phẩm nào"
            description="Tạo sản phẩm đầu tiên kèm biến thể SKU và cấu hình cờ supports_tryon để mở bán trên Storefront."
            action={
              <Button variant="primary" onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4" />
                <span>Tạo sản phẩm mới</span>
              </Button>
            }
          />
        ) : (
          <div className="overflow-hidden rounded-lg border border-border bg-surface">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-border bg-surface-subtle font-mono text-xs uppercase text-muted-foreground">
                    <th className="px-4 py-3 font-medium">Sản phẩm / Danh mục</th>
                    <th className="px-4 py-3 font-medium">Giá bán</th>
                    <th className="px-4 py-3 font-medium">Tồn khả dụng</th>
                    <th className="px-4 py-3 font-medium">Try-On (`supports_tryon`)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border text-sm">
                  {products.map((product) => {
                    const isSelected = selectedProduct?.id === product.id;
                    const supportsTryon = resolveSupportsTryon(product);
                    const minPrice =
                      product.variants.length > 0
                        ? Math.min(...product.variants.map((v) => v.priceVnd))
                        : 0;
                    const avail = product.variants.reduce(
                      (sum, v) => sum + Math.max(0, v.onHandQty - v.reservedQty),
                      0,
                    );

                    return (
                      <tr
                        key={product.id}
                        onClick={() => setSelectedProductId(product.id)}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? 'bg-surface-subtle' : 'hover:bg-surface-subtle/50'
                        }`}
                      >
                        <td className="px-4 py-3.5">
                          <p className="font-medium text-foreground">{product.name}</p>
                          <p className="font-mono text-xs text-muted-foreground">
                            {product.category.name} · {product.variants.length} SKU
                          </p>
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs tabular-nums text-foreground">
                          {formatVnd(minPrice)}
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs tabular-nums text-foreground">
                          {avail}
                        </td>
                        <td className="px-4 py-3.5">
                          {supportsTryon ? (
                            <Badge variant={product.isTryonReady ? 'accent' : 'warning'}>
                              <Sparkles className="h-3 w-3" />
                              {product.isTryonReady ? 'Sẵn sàng AR/VTON' : 'Chờ ảnh chuẩn'}
                            </Badge>
                          ) : (
                            <Badge variant="outline">Phụ kiện (ẩn Try-On)</Badge>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Right-Side Quick Inspector Drawer (Matches Stitch SCR-13) */}
      <aside className="flex flex-col gap-5 rounded-lg border border-border bg-surface-subtle p-5 xl:col-span-4">
        {selectedProduct ? (
          <>
            <div className="flex items-start justify-between gap-2 border-b border-border pb-4">
              <div className="min-w-0">
                <span className="font-mono text-[11px] uppercase text-accent">
                  Kiểm duyệt ảnh AI &amp; SKU
                </span>
                <h2 className="truncate text-base font-semibold text-foreground">
                  {selectedProduct.name}
                </h2>
              </div>
              <Badge variant={resolveSupportsTryon(selectedProduct) ? 'accent' : 'outline'}>
                {resolveSupportsTryon(selectedProduct) ? 'supports_tryon=true' : 'supports_tryon=false'}
              </Badge>
            </div>

            {/* Try-On Toggle */}
            <div className="flex items-center justify-between gap-3 rounded-md border border-border bg-surface p-3.5">
              <div>
                <p className="text-xs font-semibold text-foreground">Hiển thị Thử đồ AR / VTON</p>
                <p className="text-[11px] text-muted-foreground">
                  Bật cho Quần áo; Tắt cho Giày, Túi, Đồng hồ &amp; Trang sức
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void handleToggleSupportsTryon(selectedProduct)}
              >
                {resolveSupportsTryon(selectedProduct) ? 'Đang BẬT' : 'Đang TẮT'}
              </Button>
            </div>

            {/* OpenCV / MediaPipe Verification Metrics */}
            <div className="flex flex-col gap-2.5 rounded-md border border-border bg-surface p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Kiểm định OpenCV / MediaPipe (`T_blur ≥ 80.0`)
              </h3>
              <div className="flex items-center justify-between font-mono text-xs">
                <span className="text-muted-foreground">Laplacian Blur</span>
                <span
                  className={
                    (primaryImage?.laplacianScore ?? 0) >= 80 ? 'text-success' : 'text-warning'
                  }
                >
                  {primaryImage?.laplacianScore != null
                    ? `${primaryImage.laplacianScore.toFixed(1)} (${primaryImage.laplacianScore >= 80 ? 'Rõ nét' : 'Mờ'})`
                    : 'Chưa chấm'}
                </span>
              </div>
              <div className="flex items-center justify-between font-mono text-xs">
                <span className="text-muted-foreground">Độ sáng Y/V [55–220]</span>
                <span className="text-foreground">
                  {primaryImage?.brightnessYv != null
                    ? primaryImage.brightnessYv.toFixed(1)
                    : 'Chưa chấm'}
                </span>
              </div>
              <div className="flex items-center justify-between font-mono text-xs">
                <span className="text-muted-foreground">MediaPipe Pose</span>
                <span className="inline-flex items-center gap-1">
                  {primaryImage?.poseOk ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                      <span className="text-success">Đạt chuẩn</span>
                    </>
                  ) : (
                    <>
                      <ShieldAlert className="h-3.5 w-3.5 text-warning" />
                      <span className="text-warning">Cần ảnh mẫu</span>
                    </>
                  )}
                </span>
              </div>
            </div>

            {/* SKU Variants List */}
            <div className="flex flex-col gap-3 rounded-md border border-border bg-surface p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-foreground">
                  Biến thể SKU ({selectedProduct.variants.length})
                </h3>
                <Button variant="outline" size="sm" onClick={() => setVariantOpen(true)}>
                  + Thêm SKU
                </Button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left font-mono text-xs tabular-nums">
                  <thead>
                    <tr className="border-b border-border text-muted-foreground">
                      <th className="py-1.5">SKU</th>
                      <th className="py-1.5">Size</th>
                      <th className="py-1.5">Giá</th>
                      <th className="py-1.5">Tồn</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {selectedProduct.variants.map((v) => (
                      <tr key={v.id}>
                        <td className="py-1.5 pr-2 font-medium text-foreground">{v.sku}</td>
                        <td className="py-1.5 pr-2">{v.size}</td>
                        <td className="py-1.5 pr-2">{formatVnd(v.priceVnd)}</td>
                        <td className="py-1.5">{Math.max(0, v.onHandQty - v.reservedQty)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">Chọn một sản phẩm để kiểm duyệt ảnh &amp; SKU.</p>
        )}
      </aside>

      {/* Create Product Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Tạo sản phẩm mới"
        description="Thêm sản phẩm cha kèm SKU đầu tiên và cấu hình cờ supports_tryon."
      >
        <form onSubmit={(e) => void handleCreateProduct(e)} className="space-y-3.5">
          {formError ? <p className="text-xs text-danger">{formError}</p> : null}
          <div>
            <label className="mb-1 block text-xs font-medium text-foreground">Tên sản phẩm</label>
            <Input
              required
              value={prodName}
              onChange={(e) => {
                setProdName(e.target.value);
                if (!prodSlug) {
                  setProdSlug(
                    e.target.value
                      .toLowerCase()
                      .normalize('NFD')
                      .replace(/[\u0300-\u036f]/g, '')
                      .replace(/[^a-z0-9]+/g, '-')
                      .replace(/^-|-$/g, ''),
                  );
                }
              }}
              placeholder="VD: Áo polo dệt kim Navy"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">Slug URL</label>
              <Input
                required
                value={prodSlug}
                onChange={(e) => setProdSlug(e.target.value)}
                placeholder="ao-polo-det-kim-navy"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">Danh mục</label>
              <select
                value={prodCategoryId || categories[0]?.id || ''}
                onChange={(e) => setProdCategoryId(e.target.value)}
                className="min-h-11 w-full rounded-md border border-border bg-surface px-3 text-sm text-foreground"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">Nhóm trang phục</label>
              <select
                value={prodGarmentCat}
                onChange={(e) => {
                  const val = e.target.value as 'TOP' | 'BOTTOM' | 'ONE_PIECE' | 'OTHER';
                  setProdGarmentCat(val);
                  setProdSupportsTryon(val !== 'OTHER');
                }}
                className="min-h-11 w-full rounded-md border border-border bg-surface px-3 text-sm text-foreground"
              >
                <option value="TOP">TOP (Áo)</option>
                <option value="BOTTOM">BOTTOM (Quần &amp; Váy)</option>
                <option value="ONE_PIECE">ONE_PIECE (Đầm/Set)</option>
                <option value="OTHER">OTHER (Giày/Túi/Đồng hồ/Trang sức)</option>
              </select>
            </div>
            <div className="flex items-end pb-2">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-foreground">
                <input
                  type="checkbox"
                  checked={prodSupportsTryon}
                  onChange={(e) => setProdSupportsTryon(e.target.checked)}
                  className="h-4 w-4 accent-primary"
                />
                <span>Hỗ trợ thử đồ (`supports_tryon`)</span>
              </label>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">Mã SKU</label>
              <Input required value={prodSku} onChange={(e) => setProdSku(e.target.value)} placeholder="UB-PL-NAVY-M" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">Màu sắc</label>
              <Input required value={prodColor} onChange={(e) => setProdColor(e.target.value)} />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">Size</label>
              <Input required value={prodSize} onChange={(e) => setProdSize(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">Giá (VNĐ)</label>
              <Input required type="number" min={1000} value={prodPrice} onChange={(e) => setProdPrice(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">Tồn đầu</label>
              <Input required type="number" min={0} value={prodQty} onChange={(e) => setProdQty(e.target.value)} />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Hủy
            </Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'Đang lưu...' : 'Tạo sản phẩm'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Create Category Modal */}
      <Modal open={categoryOpen} onClose={() => setCategoryOpen(false)} title="Thêm danh mục (tối đa 2 cấp)">
        <form onSubmit={(e) => void handleCreateCategory(e)} className="space-y-3.5">
          {formError ? <p className="text-xs text-danger">{formError}</p> : null}
          <div>
            <label className="mb-1 block text-xs font-medium text-foreground">Tên danh mục</label>
            <Input required value={catName} onChange={(e) => setCatName(e.target.value)} placeholder="VD: Giày dép" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-foreground">Slug</label>
            <Input required value={catSlug} onChange={(e) => setCatSlug(e.target.value)} placeholder="giay-dep" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setCategoryOpen(false)}>
              Hủy
            </Button>
            <Button type="submit" variant="primary" disabled={saving}>
              Lưu danh mục
            </Button>
          </div>
        </form>
      </Modal>

      {/* Add Variant Modal */}
      <Modal
        open={variantOpen}
        onClose={() => setVariantOpen(false)}
        title={`Thêm biến thể SKU — ${selectedProduct?.name ?? ''}`}
      >
        <form onSubmit={(e) => void handleAddVariant(e)} className="space-y-3.5">
          {formError ? <p className="text-xs text-danger">{formError}</p> : null}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">Mã SKU</label>
              <Input required value={varSku} onChange={(e) => setVarSku(e.target.value)} placeholder="UB-SM-TRANG-XL" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">Màu sắc</label>
              <Input required value={varColor} onChange={(e) => setVarColor(e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">Size</label>
              <Input required value={varSize} onChange={(e) => setVarSize(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">Giá (VNĐ)</label>
              <Input required type="number" min={1000} value={varPrice} onChange={(e) => setVarPrice(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">Tồn kho</label>
              <Input required type="number" min={0} value={varQty} onChange={(e) => setVarQty(e.target.value)} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setVariantOpen(false)}>
              Hủy
            </Button>
            <Button type="submit" variant="primary" disabled={saving}>
              Lưu SKU
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
