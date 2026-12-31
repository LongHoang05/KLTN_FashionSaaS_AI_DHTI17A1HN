'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  ImagePlus,
  Pencil,
  Plus,
  RefreshCcw,
  Search,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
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
import { ImageDropzone } from './image-dropzone';
import {
  GARMENT_GROUP_OPTIONS,
  generateFashionSku,
  inferGarmentCategory,
  PRESET_COLORS,
  PRESET_SIZES,
  type UploadedImageAnalysis,
} from './media-sku-utils';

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
  lowStockThreshold?: number;
  isActive?: boolean;
}

interface MerchantProductRow {
  id: string;
  slug: string;
  name: string;
  description: string;
  garmentCategory: 'TOP' | 'BOTTOM' | 'ONE_PIECE' | 'OTHER';
  colorFamily: string;
  fitType: string;
  status: 'DRAFT' | 'VALIDATING_MEDIA' | 'ACTIVE' | 'HIDDEN' | 'DISCONTINUED';
  embeddingStatus?: 'PENDING_SYNC' | 'SYNCED' | 'FAILED';
  isTryonReady: boolean;
  attributes: Record<string, unknown>;
  sizeChartJson: Record<string, { h?: [number, number]; w?: [number, number] }>;
  category: { id: string; slug: string; name: string };
  variants: ProductVariantRow[];
  images: ProductImageRow[];
}

type FashionGroupKey = 'all' | 'ao' | 'quan-vay' | 'giay-dep' | 'tui-xach' | 'trang-suc-dong-ho';

const FASHION_GROUP_FILTERS: Array<{ key: FashionGroupKey; label: string }> = [
  { key: 'all', label: 'Tất cả' },
  { key: 'ao', label: 'Áo' },
  { key: 'quan-vay', label: 'Quần & Váy' },
  { key: 'giay-dep', label: 'Giày dép' },
  { key: 'tui-xach', label: 'Túi xách' },
  { key: 'trang-suc-dong-ho', label: 'Trang sức & Đồng hồ' },
];

const PAGE_SIZE = 6;

function slugifyVietnamese(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function resolveSupportsTryon(product: MerchantProductRow): boolean {
  if (typeof product.attributes?.supports_tryon === 'boolean') {
    return product.attributes.supports_tryon;
  }
  return product.garmentCategory !== 'OTHER';
}

function classifyFashionGroup(product: MerchantProductRow): Exclude<FashionGroupKey, 'all'> {
  const haystack = `${product.category.slug} ${product.category.name} ${product.name}`.toLowerCase();
  if (product.garmentCategory === 'TOP') return 'ao';
  if (product.garmentCategory === 'BOTTOM' || product.garmentCategory === 'ONE_PIECE') {
    return 'quan-vay';
  }
  if (haystack.includes('giay') || haystack.includes('giày') || haystack.includes('sneaker') || haystack.includes('dep')) {
    return 'giay-dep';
  }
  if (haystack.includes('tui') || haystack.includes('túi') || haystack.includes('balo') || haystack.includes('tote')) {
    return 'tui-xach';
  }
  return 'trang-suc-dong-ho';
}

export function ProductsManagerView() {
  const session = useDashboardSession();
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [products, setProducts] = useState<MerchantProductRow[]>([]);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Filters & Pagination (Stitch SCR-13)
  const [groupFilter, setGroupFilter] = useState<FashionGroupKey>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [tryonFilter, setTryonFilter] = useState<'all' | 'supported' | 'unsupported'>('all');
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'ACTIVE' | 'DRAFT' | 'HIDDEN' | 'DISCONTINUED'
  >('all');
  const [embeddingFilter, setEmbeddingFilter] = useState<'all' | 'SYNCED' | 'PENDING_SYNC'>('all');
  const [currentPage, setCurrentPage] = useState(1);

  // Modals
  const [createOpen, setCreateOpen] = useState(false);
  const [editProduct, setEditProduct] = useState<MerchantProductRow | null>(null);
  const [deleteProductTarget, setDeleteProductTarget] = useState<MerchantProductRow | null>(null);
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [variantOpen, setVariantOpen] = useState(false);
  const [editVariantTarget, setEditVariantTarget] = useState<ProductVariantRow | null>(null);
  const [imageModalOpen, setImageModalOpen] = useState(false);

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Create Product form state
  const [prodName, setProdName] = useState('');
  const [prodSlug, setProdSlug] = useState('');
  const [customSlugOpen, setCustomSlugOpen] = useState(false);
  const [prodDesc, setProdDesc] = useState('');
  const [prodCategoryId, setProdCategoryId] = useState('');
  const [prodGarmentCat, setProdGarmentCat] = useState<'TOP' | 'BOTTOM' | 'ONE_PIECE' | 'OTHER'>('TOP');
  const [garmentManual, setGarmentManual] = useState(false);
  const [garmentAutoMatched, setGarmentAutoMatched] = useState(false);
  const [prodStatus, setProdStatus] = useState<'ACTIVE' | 'DRAFT'>('ACTIVE');
  const [prodSupportsTryon, setProdSupportsTryon] = useState(true);
  const [prodImageUrl, setProdImageUrl] = useState('');
  const [prodImageMetrics, setProdImageMetrics] = useState<UploadedImageAnalysis | null>(null);
  const [matrixColors, setMatrixColors] = useState<string[]>(['Trắng']);
  const [customColorInput, setCustomColorInput] = useState('');
  const [matrixSizes, setMatrixSizes] = useState<string[]>(['M', 'L']);
  const [prodPrice, setProdPrice] = useState('390000');
  const [prodQty, setProdQty] = useState('10');
  const [variantOverrides, setVariantOverrides] = useState<
    Record<string, { sku?: string; priceVnd?: string; onHandQty?: string; excluded?: boolean }>
  >({});

  // Edit Product form state
  const [editName, setEditName] = useState('');
  const [editSlug, setEditSlug] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editCategoryId, setEditCategoryId] = useState('');
  const [editGarmentCat, setEditGarmentCat] = useState<'TOP' | 'BOTTOM' | 'ONE_PIECE' | 'OTHER'>('TOP');
  const [editStatus, setEditStatus] = useState<
    'DRAFT' | 'VALIDATING_MEDIA' | 'ACTIVE' | 'HIDDEN' | 'DISCONTINUED'
  >('ACTIVE');
  const [editSupportsTryon, setEditSupportsTryon] = useState(true);

  // Create Category form state
  const [catName, setCatName] = useState('');
  const [catSlug, setCatSlug] = useState('');
  const [catSlugManual, setCatSlugManual] = useState(false);

  // Add / Edit Variant form state
  const [varSku, setVarSku] = useState('');
  const [varColor, setVarColor] = useState('Đen');
  const [varSize, setVarSize] = useState('L');
  const [varPrice, setVarPrice] = useState('420000');
  const [varQty, setVarQty] = useState('8');
  const [varLowStock, setVarLowStock] = useState('5');

  // Add / Re-inspect Product Image form state
  const [imgPath, setImgPath] = useState('');
  const [imgLaplacian, setImgLaplacian] = useState('138.4');
  const [imgBrightness, setImgBrightness] = useState('146.0');
  const [imgPoseOk, setImgPoseOk] = useState(true);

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
      setProdCategoryId((prev) => (prev && cats.some((c) => c.id === prev) ? prev : (cats[0]?.id ?? '')));
      setSelectedProductId((prev) =>
        prev && prods.some((p) => p.id === prev) ? prev : (prods[0]?.id ?? null),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải danh sách sản phẩm.');
    } finally {
      setLoading(false);
    }
  }, [session.tenantId, session.accessToken]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Group counts for 5-category bar
  const groupCounts = useMemo(() => {
    const counts: Record<FashionGroupKey, number> = {
      all: products.length,
      ao: 0,
      'quan-vay': 0,
      'giay-dep': 0,
      'tui-xach': 0,
      'trang-suc-dong-ho': 0,
    };
    for (const p of products) {
      counts[classifyFashionGroup(p)] += 1;
    }
    return counts;
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((product) => {
      if (groupFilter !== 'all' && classifyFashionGroup(product) !== groupFilter) {
        return false;
      }
      if (tryonFilter === 'supported' && !resolveSupportsTryon(product)) {
        return false;
      }
      if (tryonFilter === 'unsupported' && resolveSupportsTryon(product)) {
        return false;
      }
      if (statusFilter !== 'all' && product.status !== statusFilter) {
        return false;
      }
      if (embeddingFilter === 'SYNCED' && product.embeddingStatus !== 'SYNCED') {
        return false;
      }
      if (embeddingFilter === 'PENDING_SYNC' && product.embeddingStatus === 'SYNCED') {
        return false;
      }
      if (q) {
        const matchName = product.name.toLowerCase().includes(q);
        const matchSlug = product.slug.toLowerCase().includes(q);
        const matchSku = product.variants.some((v) => v.sku.toLowerCase().includes(q));
        if (!matchName && !matchSlug && !matchSku) return false;
      }
      return true;
    });
  }, [products, groupFilter, tryonFilter, statusFilter, embeddingFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const pageStart = (safePage - 1) * PAGE_SIZE;
  const paginatedProducts = filteredProducts.slice(pageStart, pageStart + PAGE_SIZE);

  const selectedProduct =
    products.find((p) => p.id === selectedProductId) ??
    paginatedProducts[0] ??
    filteredProducts[0] ??
    null;
  const primaryImage = selectedProduct?.images[0] ?? null;

  function openCreateModal() {
    setFormError(null);
    setProdName('');
    setProdSlug('');
    setCustomSlugOpen(false);
    setProdDesc('');
    setProdImageUrl('');
    setProdImageMetrics(null);
    setMatrixColors(['Trắng']);
    setCustomColorInput('');
    setMatrixSizes(['M', 'L']);
    setProdPrice('390000');
    setProdQty('10');
    setVariantOverrides({});
    setProdStatus('ACTIVE');
    setProdGarmentCat('TOP');
    setGarmentManual(false);
    setGarmentAutoMatched(false);
    setProdSupportsTryon(true);
    setCreateOpen(true);
  }

  function applyGarmentSelection(
    nextCat: 'TOP' | 'BOTTOM' | 'ONE_PIECE' | 'OTHER',
    isManual: boolean,
    matched = false,
  ) {
    setProdGarmentCat(nextCat);
    setProdSupportsTryon(nextCat !== 'OTHER');
    setGarmentManual(isManual);
    setGarmentAutoMatched(!isManual && matched);
    if (nextCat === 'OTHER') {
      setMatrixSizes(['FS']);
    } else if (matrixSizes.length === 1 && matrixSizes[0] === 'FS') {
      setMatrixSizes(['M', 'L']);
    }
  }

  const matrixRows = useMemo(() => {
    const rows: Array<{
      key: string;
      colorName: string;
      size: string;
      autoSku: string;
      sku: string;
      priceVnd: string;
      onHandQty: string;
    }> = [];
    for (const colorName of matrixColors) {
      for (const size of matrixSizes) {
        const key = `${colorName}__${size}`;
        const ov = variantOverrides[key];
        if (ov?.excluded) continue;
        const autoSku = generateFashionSku(session.tenantSlug, prodName, colorName, size);
        rows.push({
          key,
          colorName,
          size,
          autoSku,
          sku: ov?.sku !== undefined ? ov.sku : autoSku,
          priceVnd: ov?.priceVnd !== undefined ? ov.priceVnd : prodPrice,
          onHandQty: ov?.onHandQty !== undefined ? ov.onHandQty : prodQty,
        });
      }
    }
    return rows;
  }, [matrixColors, matrixSizes, variantOverrides, session.tenantSlug, prodName, prodPrice, prodQty]);

  function toggleMatrixColor(color: string) {
    setMatrixColors((prev) => {
      if (prev.includes(color)) {
        return prev.length > 1 ? prev.filter((c) => c !== color) : prev;
      }
      return [...prev, color];
    });
  }

  function handleAddCustomColor() {
    const clean = customColorInput.trim();
    if (!clean) return;
    if (!matrixColors.some((c) => c.toLowerCase() === clean.toLowerCase())) {
      setMatrixColors((prev) => [...prev, clean]);
    }
    setCustomColorInput('');
  }

  function toggleMatrixSize(size: string) {
    setMatrixSizes((prev) => {
      if (prev.includes(size)) {
        return prev.length > 1 ? prev.filter((s) => s !== size) : prev;
      }
      return [...prev, size];
    });
  }

  function openEditModal(product: MerchantProductRow) {
    setFormError(null);
    setEditProduct(product);
    setEditName(product.name);
    setEditSlug(product.slug);
    setEditDesc(product.description ?? '');
    setEditCategoryId(product.category.id);
    setEditGarmentCat(product.garmentCategory);
    setEditStatus(product.status);
    setEditSupportsTryon(resolveSupportsTryon(product));
  }

  function openEditVariantModal(variant: ProductVariantRow) {
    setFormError(null);
    setEditVariantTarget(variant);
    setVarSku(variant.sku);
    setVarColor(variant.colorName);
    setVarSize(variant.size);
    setVarPrice(String(variant.priceVnd));
    setVarLowStock(String(variant.lowStockThreshold ?? 5));
  }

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
      setCatSlugManual(false);
      setNotice('Đã thêm danh mục mới thành công.');
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Không thể tạo danh mục.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteCategory(category: CategoryItem) {
    setFormError(null);
    setSaving(true);
    try {
      await merchantFetch(`/merchant/categories/${category.id}`, {
        tenantId: session.tenantId,
        accessToken: session.accessToken,
        method: 'DELETE',
      });
      setNotice(`Đã xóa danh mục "${category.name}".`);
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Không thể xóa danh mục.');
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateProduct(event: FormEvent) {
    event.preventDefault();
    if (matrixRows.length === 0) {
      setFormError('Cần chọn ít nhất 1 tổ hợp Màu × Size để tạo sản phẩm.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const created = await merchantFetch<MerchantProductRow>('/merchant/products', {
        tenantId: session.tenantId,
        accessToken: session.accessToken,
        method: 'POST',
        body: {
          categoryId: prodCategoryId || categories[0]?.id,
          name: prodName.trim(),
          ...(customSlugOpen && prodSlug.trim() ? { slug: prodSlug.trim().toLowerCase() } : {}),
          description: prodDesc.trim(),
          garmentCategory: prodGarmentCat,
          status: prodStatus,
          attributes: { supports_tryon: prodSupportsTryon },
          sizeChartJson: prodSupportsTryon
            ? {
                S: { h: [155, 164], w: [45, 53] },
                M: { h: [162, 170], w: [52, 61] },
                L: { h: [168, 176], w: [60, 70] },
                XL: { h: [174, 182], w: [69, 80] },
              }
            : {},
          ...(prodImageUrl.trim() ? { primaryImageUrl: prodImageUrl.trim() } : {}),
          ...(prodImageMetrics
            ? {
                primaryImageMetrics: {
                  laplacianScore: prodImageMetrics.laplacianScore,
                  brightnessYv: prodImageMetrics.brightnessYv,
                  poseOk: prodImageMetrics.poseOk,
                  fileSizeKb: prodImageMetrics.fileSizeKb,
                },
              }
            : {}),
          variants: matrixRows.map((row) => {
            const ov = variantOverrides[row.key];
            const customSku = ov?.sku?.trim();
            return {
              ...(customSku && customSku !== row.autoSku ? { sku: customSku.toUpperCase() } : {}),
              colorName: row.colorName,
              size: row.size.toUpperCase(),
              priceVnd: Number(row.priceVnd) || Number(prodPrice) || 100000,
              onHandQty: Math.max(0, Number(row.onHandQty) || 0),
            };
          }),
        },
      });
      setCreateOpen(false);
      setSelectedProductId(created.id);
      setNotice(
        `Đã tạo sản phẩm "${created.name}" kèm ${matrixRows.length} biến thể SKU tự động.`,
      );
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Không thể tạo sản phẩm mới.');
    } finally {
      setSaving(false);
    }
  }

  async function handleUpdateProduct(event: FormEvent) {
    event.preventDefault();
    if (!editProduct) return;
    setSaving(true);
    setFormError(null);
    try {
      await merchantFetch(`/merchant/products/${editProduct.id}`, {
        tenantId: session.tenantId,
        accessToken: session.accessToken,
        method: 'PATCH',
        body: {
          categoryId: editCategoryId,
          name: editName.trim(),
          slug: editSlug.trim().toLowerCase(),
          description: editDesc.trim(),
          garmentCategory: editGarmentCat,
          status: editStatus,
          attributes: { ...(editProduct.attributes ?? {}), supports_tryon: editSupportsTryon },
        },
      });
      setEditProduct(null);
      setNotice(`Đã cập nhật sản phẩm "${editName.trim()}".`);
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Không thể cập nhật sản phẩm.');
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDeleteProduct() {
    if (!deleteProductTarget) return;
    setSaving(true);
    setFormError(null);
    try {
      const res = await merchantFetch<{ id: string; mode: 'DELETED' | 'ARCHIVED'; message: string }>(
        `/merchant/products/${deleteProductTarget.id}`,
        {
          tenantId: session.tenantId,
          accessToken: session.accessToken,
          method: 'DELETE',
        },
      );
      setDeleteProductTarget(null);
      setNotice(res.message);
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Không thể xóa sản phẩm.');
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
          ...(varSku.trim() ? { sku: varSku.trim().toUpperCase() } : {}),
          colorName: varColor.trim(),
          size: varSize.trim().toUpperCase(),
          priceVnd: Number(varPrice),
          onHandQty: Number(varQty),
          lowStockThreshold: Number(varLowStock) || 5,
        },
      });
      setVarSku('');
      setVariantOpen(false);
      setNotice('Đã thêm biến thể SKU mới.');
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Không thể thêm biến thể SKU.');
    } finally {
      setSaving(false);
    }
  }

  async function handleUpdateVariant(event: FormEvent) {
    event.preventDefault();
    if (!editVariantTarget) return;
    setSaving(true);
    setFormError(null);
    try {
      await merchantFetch(`/merchant/variants/${editVariantTarget.id}`, {
        tenantId: session.tenantId,
        accessToken: session.accessToken,
        method: 'PATCH',
        body: {
          sku: varSku.trim().toUpperCase(),
          colorName: varColor.trim(),
          size: varSize.trim().toUpperCase(),
          priceVnd: Number(varPrice),
          lowStockThreshold: Number(varLowStock) || 5,
        },
      });
      setEditVariantTarget(null);
      setNotice(`Đã cập nhật SKU ${varSku.trim().toUpperCase()}.`);
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Không thể cập nhật SKU.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteVariant(variant: ProductVariantRow) {
    if (!window.confirm(`Xóa biến thể SKU "${variant.sku}" (${variant.colorName} / ${variant.size})?`)) {
      return;
    }
    try {
      const res = await merchantFetch<{ message: string }>(`/merchant/variants/${variant.id}`, {
        tenantId: session.tenantId,
        accessToken: session.accessToken,
        method: 'DELETE',
      });
      setNotice(res.message);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xóa biến thể SKU.');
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
      setNotice(
        `Đã ${nextValue ? 'BẬT' : 'TẮT'} cờ supports_tryon cho "${product.name}".`,
      );
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật cờ supports_tryon.');
    }
  }

  async function handleAddProductImage(event: FormEvent) {
    event.preventDefault();
    if (!selectedProduct) return;
    if (!imgPath.trim()) {
      setFormError('Hãy kéo-thả ảnh từ máy tính hoặc dán URL ảnh trước khi lưu.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      await merchantFetch(`/merchant/products/${selectedProduct.id}/images`, {
        tenantId: session.tenantId,
        accessToken: session.accessToken,
        method: 'POST',
        body: {
          storagePath: imgPath.trim(),
          isPrimary: true,
          isFlatlay: true,
          laplacianScore: Number(imgLaplacian),
          brightnessYv: Number(imgBrightness),
          poseOk: imgPoseOk,
        },
      });
      setImageModalOpen(false);
      setImgPath('');
      setNotice('Đã lưu ảnh sản phẩm và cập nhật kết quả kiểm định OpenCV / MediaPipe.');
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Không thể lưu ảnh kiểm định.');
    } finally {
      setSaving(false);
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
    <div className="flex flex-col gap-6 xl:flex-row xl:items-start">
      {/* Center Product & SKU Table (Matches Stitch SCR-13) */}
      <div className="flex min-w-0 flex-1 flex-col gap-5">
        {/* Topbar */}
        <header className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="mb-1 font-mono text-xs text-muted-foreground">
              Quản trị cửa hàng / <span className="font-medium text-foreground">Sản phẩm &amp; Media</span>
            </p>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              Quản lý Sản phẩm &amp; Ảnh Thử đồ AI
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setFormError(null);
                setCategoryOpen(true);
              }}
            >
              + Danh mục ({categories.length})
            </Button>
            <Button variant="primary" size="sm" onClick={openCreateModal}>
              <Plus className="h-4 w-4" />
              <span>Thêm sản phẩm mới</span>
            </Button>
          </div>
        </header>

        {notice ? (
          <div className="flex items-center justify-between rounded-md border border-success/40 bg-surface-subtle px-4 py-2.5 text-sm text-success">
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="ml-3 text-xs text-muted-foreground hover:text-foreground"
            >
              Đóng
            </button>
          </div>
        ) : null}

        {/* 5-Category Filter Bar + Search & Filters (Matches Stitch SCR-13) */}
        <section className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {FASHION_GROUP_FILTERS.map((group) => {
              const active = groupFilter === group.key;
              return (
                <button
                  key={group.key}
                  type="button"
                  onClick={() => {
                    setGroupFilter(group.key);
                    setCurrentPage(1);
                  }}
                  className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs transition-colors ${
                    active
                      ? 'bg-primary font-medium text-primary-foreground'
                      : 'border border-border bg-surface-subtle text-foreground hover:border-primary'
                  }`}
                >
                  {group.label} ({groupCounts[group.key]})
                </button>
              );
            })}
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="flex h-9 flex-1 items-center rounded-md border border-border bg-surface-subtle px-3">
              <Search className="mr-2 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Tìm theo tên sản phẩm, slug hoặc mã SKU..."
                className="w-full border-0 bg-transparent p-0 text-[13px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-0"
              />
            </div>

            <select
              aria-label="Trạng thái Try-On"
              value={tryonFilter}
              onChange={(e) => {
                setTryonFilter(e.target.value as 'all' | 'supported' | 'unsupported');
                setCurrentPage(1);
              }}
              className="h-9 rounded-md border border-border bg-surface-subtle px-3 text-xs text-foreground"
            >
              <option value="all">Trạng thái Try-On: Tất cả</option>
              <option value="supported">Hỗ trợ AR/VTON</option>
              <option value="unsupported">Không áp dụng (Phụ kiện)</option>
            </select>

            <select
              aria-label="Trạng thái bán"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(
                  e.target.value as 'all' | 'ACTIVE' | 'DRAFT' | 'HIDDEN' | 'DISCONTINUED',
                );
                setCurrentPage(1);
              }}
              className="h-9 rounded-md border border-border bg-surface-subtle px-3 text-xs text-foreground"
            >
              <option value="all">Trạng thái: Tất cả</option>
              <option value="ACTIVE">Đang bán (ACTIVE)</option>
              <option value="DRAFT">Bản nháp (DRAFT)</option>
              <option value="HIDDEN">Đang ẩn (HIDDEN)</option>
              <option value="DISCONTINUED">Ngừng bán (DISCONTINUED)</option>
            </select>

            <select
              aria-label="Đồng bộ Vector AI"
              value={embeddingFilter}
              onChange={(e) => {
                setEmbeddingFilter(e.target.value as 'all' | 'SYNCED' | 'PENDING_SYNC');
                setCurrentPage(1);
              }}
              className="h-9 rounded-md border border-border bg-surface-subtle px-3 text-xs text-foreground"
            >
              <option value="all">Vector AI: Tất cả</option>
              <option value="SYNCED">Đã đồng bộ 512d/1024d</option>
              <option value="PENDING_SYNC">Chờ đồng bộ</option>
            </select>
          </div>
        </section>

        {/* Product Table (Matches Stitch SCR-13 + Edit/Delete Actions) */}
        {filteredProducts.length === 0 ? (
          <EmptyState
            title={
              products.length === 0
                ? 'Cửa hàng chưa có sản phẩm nào'
                : 'Không tìm thấy sản phẩm khớp bộ lọc'
            }
            description={
              products.length === 0
                ? 'Tạo sản phẩm đầu tiên kèm biến thể SKU và cấu hình cờ supports_tryon để mở bán trên Storefront.'
                : 'Thử xóa từ khóa tìm kiếm hoặc đặt lại bộ lọc danh mục/trạng thái.'
            }
            action={
              products.length === 0 ? (
                <Button variant="primary" onClick={openCreateModal}>
                  <Plus className="h-4 w-4" />
                  <span>Thêm sản phẩm mới</span>
                </Button>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setGroupFilter('all');
                    setSearchQuery('');
                    setTryonFilter('all');
                    setStatusFilter('all');
                    setEmbeddingFilter('all');
                  }}
                >
                  Đặt lại bộ lọc
                </Button>
              )
            }
          />
        ) : (
          <div className="overflow-hidden rounded-lg border border-border bg-surface">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-border bg-surface-subtle font-mono text-[11px] uppercase text-muted-foreground">
                    <th className="px-4 py-3 font-medium">Sản phẩm / SKU</th>
                    <th className="px-3 py-3 font-medium">Danh mục</th>
                    <th className="px-3 py-3 font-medium">Giá bán</th>
                    <th className="px-3 py-3 font-medium">Tồn kho</th>
                    <th className="px-3 py-3 font-medium">Cờ Try-On</th>
                    <th className="px-3 py-3 font-medium">Dual Embedding</th>
                    <th className="px-4 py-3 text-right font-medium">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border text-[13px]">
                  {paginatedProducts.map((product) => {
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
                    const thumb = product.images[0]?.storagePath;
                    const firstSku = product.variants[0]?.sku ?? product.slug;

                    return (
                      <tr
                        key={product.id}
                        onClick={() => setSelectedProductId(product.id)}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? 'bg-surface-subtle' : 'hover:bg-surface-subtle/50'
                        }`}
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            {thumb ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={thumb}
                                alt={product.name}
                                className="h-12 w-10 shrink-0 rounded-sm border border-border bg-surface-subtle object-cover"
                              />
                            ) : (
                              <div className="flex h-12 w-10 shrink-0 items-center justify-center rounded-sm border border-border bg-surface-subtle font-mono text-[10px] text-muted-foreground">
                                IMG
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <p className="truncate font-medium text-foreground">{product.name}</p>
                                {product.status !== 'ACTIVE' ? (
                                  <span className="rounded-sm border border-border bg-surface-subtle px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                                    {product.status}
                                  </span>
                                ) : null}
                              </div>
                              <p className="font-mono text-[11px] tabular-nums text-muted-foreground">
                                {firstSku} · {product.variants.length} SKU
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3 text-muted-foreground">{product.category.name}</td>
                        <td className="whitespace-nowrap px-3 py-3 font-mono tabular-nums text-foreground">
                          {formatVnd(minPrice)}
                        </td>
                        <td
                          className={`whitespace-nowrap px-3 py-3 font-mono tabular-nums ${
                            avail <= 5 ? 'font-semibold text-danger' : 'text-foreground'
                          }`}
                        >
                          {avail} sp
                        </td>
                        <td className="px-3 py-3">
                          {supportsTryon ? (
                            <span className="inline-block rounded-sm bg-accent/10 px-2 py-0.5 font-mono text-[11px] font-medium text-accent">
                              {product.isTryonReady
                                ? 'Hỗ trợ AR/VTON · Ảnh đạt chuẩn ✓'
                                : 'Hỗ trợ AR/VTON · Chờ ảnh chuẩn'}
                            </span>
                          ) : (
                            <span className="inline-block rounded-sm border border-border bg-surface-subtle px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
                              Không áp dụng Try-On (Phụ kiện)
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-3 font-mono text-[11px]">
                          {product.embeddingStatus === 'SYNCED' ? (
                            <span className="text-success">Đã đồng bộ 512d/1024d ✓</span>
                          ) : (
                            <span className="text-warning">Chờ đồng bộ...</span>
                          )}
                        </td>
                        <td
                          className="px-4 py-3 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              title="Chỉnh sửa sản phẩm"
                              onClick={() => openEditModal(product)}
                              className="inline-flex h-8 items-center gap-1 rounded-sm border border-border bg-surface px-2 text-xs font-medium text-foreground hover:bg-surface-subtle"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              <span>Sửa</span>
                            </button>
                            <button
                              type="button"
                              title="Xóa sản phẩm"
                              onClick={() => {
                                setFormError(null);
                                setDeleteProductTarget(product);
                              }}
                              className="inline-flex h-8 items-center gap-1 rounded-sm border border-danger/30 bg-surface px-2 text-xs font-medium text-danger hover:bg-danger/10"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>Xóa</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination Bar (Matches Stitch SCR-13) */}
            <div className="flex items-center justify-between border-t border-border bg-surface-subtle px-4 py-3 font-mono text-xs text-muted-foreground">
              <span>
                Hiển thị {pageStart + 1}–{Math.min(pageStart + PAGE_SIZE, filteredProducts.length)} trên{' '}
                {filteredProducts.length} sản phẩm
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="h-8 w-8 rounded-sm border border-border bg-surface text-muted-foreground hover:text-foreground disabled:opacity-40"
                >
                  &lt;
                </button>
                {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((page) => (
                  <button
                    key={page}
                    type="button"
                    onClick={() => setCurrentPage(page)}
                    className={`h-8 w-8 rounded-sm font-semibold ${
                      page === safePage
                        ? 'bg-primary text-primary-foreground'
                        : 'border border-border bg-surface text-foreground hover:border-primary'
                    }`}
                  >
                    {page}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="h-8 w-8 rounded-sm border border-border bg-surface text-muted-foreground hover:text-foreground disabled:opacity-40"
                >
                  &gt;
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Right Panel: MediaPipe & OpenCV Inspector + SKU CRUD (Matches Stitch SCR-13) */}
      <aside className="flex w-full shrink-0 flex-col gap-5 rounded-lg border border-border bg-surface-subtle p-5 xl:w-80">
        {selectedProduct ? (
          <>
            <div className="flex items-start justify-between gap-2 border-b border-border pb-4">
              <div className="min-w-0">
                <span className="font-mono text-[11px] font-medium uppercase text-accent">
                  MediaPipe &amp; OpenCV Inspector
                </span>
                <h2 className="truncate text-base font-semibold text-foreground">
                  {selectedProduct.variants[0]?.sku ?? selectedProduct.name}
                </h2>
                <p className="truncate text-xs text-muted-foreground">{selectedProduct.name}</p>
              </div>
              <Badge variant={selectedProduct.isTryonReady ? 'accent' : 'outline'}>
                {selectedProduct.isTryonReady ? 'Đạt chuẩn' : 'Chờ ảnh'}
              </Badge>
            </div>

            {/* Quick Product Edit / Delete Actions */}
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" size="sm" onClick={() => openEditModal(selectedProduct)}>
                <Pencil className="h-3.5 w-3.5" />
                <span>Sửa sản phẩm</span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="border-danger/40 text-danger hover:bg-danger/10"
                onClick={() => {
                  setFormError(null);
                  setDeleteProductTarget(selectedProduct);
                }}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Xóa sản phẩm</span>
              </Button>
            </div>

            {/* Original Product Image + 3 Real Metrics (Stitch SCR-13) */}
            <div className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-4">
              <div className="mx-auto aspect-[3/4] w-40 overflow-hidden rounded-sm border border-border bg-surface-subtle">
                {primaryImage?.storagePath ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={primaryImage.storagePath}
                    alt={selectedProduct.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center gap-1 p-3 text-center text-xs text-muted-foreground">
                    <ImagePlus className="h-5 w-5" />
                    <span>Chưa có ảnh sản phẩm</span>
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-2 font-mono text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Độ nét Laplacian:</span>
                  <span
                    className={
                      (primaryImage?.laplacianScore ?? 0) >= 80
                        ? 'font-semibold text-success'
                        : 'text-warning'
                    }
                  >
                    {primaryImage?.laplacianScore != null
                      ? `${primaryImage.laplacianScore.toFixed(1)} ≥ 80 ${primaryImage.laplacianScore >= 80 ? '✓' : '✗'}`
                      : 'Chưa chấm'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Độ sáng Y/V:</span>
                  <span className="font-semibold text-foreground">
                    {primaryImage?.brightnessYv != null
                      ? `${primaryImage.brightnessYv.toFixed(0)} ∈ [55, 220]`
                      : 'Chưa chấm'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">MediaPipe Pose:</span>
                  <span className="inline-flex items-center gap-1 font-semibold">
                    {primaryImage?.poseOk ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                        <span className="text-success">Hợp lệ ✓</span>
                      </>
                    ) : (
                      <>
                        <ShieldAlert className="h-3.5 w-3.5 text-warning" />
                        <span className="text-warning">Cần kiểm định</span>
                      </>
                    )}
                  </span>
                </div>
              </div>
            </div>

            {/* Dual Vector Status + Try-On Toggle */}
            <div className="flex flex-col gap-2.5 rounded-lg border border-border bg-surface p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[13px] font-semibold text-foreground">Trạng thái Dual Embedding</h3>
                <button
                  type="button"
                  onClick={() => void handleToggleSupportsTryon(selectedProduct)}
                  className="rounded-sm border border-border bg-surface-subtle px-2 py-0.5 font-mono text-[11px] font-medium text-foreground hover:border-primary"
                >
                  Try-On: {resolveSupportsTryon(selectedProduct) ? 'BẬT' : 'TẮT'}
                </button>
              </div>
              <div className="flex flex-col gap-1 font-mono text-xs">
                <span
                  className={
                    selectedProduct.embeddingStatus === 'SYNCED' ? 'text-success' : 'text-warning'
                  }
                >
                  FashionCLIP 512d {selectedProduct.embeddingStatus === 'SYNCED' ? '✓' : '· Chờ sync'}
                </span>
                <span
                  className={
                    selectedProduct.embeddingStatus === 'SYNCED' ? 'text-success' : 'text-warning'
                  }
                >
                  Vietnamese_Embedding 1024d{' '}
                  {selectedProduct.embeddingStatus === 'SYNCED' ? '✓' : '· Chờ sync'}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setFormError(null);
                setImgPath(primaryImage?.storagePath ?? '');
                setImageModalOpen(true);
              }}
              className="min-h-10 w-full rounded-md border border-primary bg-surface px-4 py-2 text-[13px] font-medium text-primary transition-colors hover:bg-primary hover:text-primary-foreground"
            >
              Tải ảnh mới / Kiểm định lại
            </button>

            {/* SKU Variants List with Edit / Delete */}
            <div className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-[13px] font-semibold text-foreground">
                  Biến thể SKU ({selectedProduct.variants.length})
                </h3>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setFormError(null);
                    setVarSku('');
                    setVarColor('Đen');
                    setVarSize('L');
                    setVarPrice('420000');
                    setVarQty('8');
                    setVariantOpen(true);
                  }}
                >
                  + Thêm SKU
                </Button>
              </div>

              <div className="flex flex-col divide-y divide-border">
                {selectedProduct.variants.map((v) => (
                  <div key={v.id} className="flex items-center justify-between gap-2 py-2">
                    <div className="min-w-0 font-mono text-[11px]">
                      <p className="truncate font-semibold text-foreground">
                        {v.sku}{' '}
                        {v.isActive === false ? (
                          <span className="text-muted-foreground">(Ẩn)</span>
                        ) : null}
                      </p>
                      <p className="text-muted-foreground">
                        {v.colorName} · Size {v.size} · {formatVnd(v.priceVnd)} · Tồn{' '}
                        {Math.max(0, v.onHandQty - v.reservedQty)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        title="Sửa SKU"
                        onClick={() => openEditVariantModal(v)}
                        className="rounded-sm border border-border p-1 text-muted-foreground hover:text-foreground"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Xóa SKU"
                        onClick={() => void handleDeleteVariant(v)}
                        className="rounded-sm border border-danger/30 p-1 text-danger hover:bg-danger/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">
            Chọn một sản phẩm trong bảng để xem kiểm định OpenCV / MediaPipe và quản lý SKU.
          </p>
        )}
      </aside>

      {/* Create Product Modal (Auto-slug + Drag-and-Drop Image + Color x Size Matrix) */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Thêm sản phẩm mới"
        description="Kéo ảnh từ máy tính, chọn các Màu × Size để tự sinh nhiều SKU cùng lúc."
      >
        <form
          onSubmit={(e) => void handleCreateProduct(e)}
          className="max-h-[75vh] space-y-3.5 overflow-y-auto pr-1"
        >
          {formError ? <p className="text-xs text-danger">{formError}</p> : null}
          <div>
            <label className="mb-1 block text-xs font-medium text-foreground">Tên sản phẩm</label>
            <Input
              required
              value={prodName}
              onChange={(e) => {
                const nextName = e.target.value;
                setProdName(nextName);
                if (!garmentManual) {
                  const catName = categories.find(
                    (c) => c.id === (prodCategoryId || categories[0]?.id),
                  )?.name;
                  const inferred = inferGarmentCategory(nextName, catName);
                  applyGarmentSelection(inferred.category, false, inferred.matched);
                }
              }}
              placeholder="VD: Áo polo dệt kim Navy, Quần tây Be, Mũ len..."
            />
            <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
              <span className="truncate font-mono">
                URL tự động: /s/{session.tenantSlug}/products/
                {customSlugOpen && prodSlug.trim()
                  ? prodSlug.trim().toLowerCase()
                  : slugifyVietnamese(prodName) || 'tu-dong-tao'}
              </span>
              <button
                type="button"
                onClick={() => {
                  if (!customSlugOpen && !prodSlug) {
                    setProdSlug(slugifyVietnamese(prodName));
                  }
                  setCustomSlugOpen((v) => !v);
                }}
                className="shrink-0 font-medium text-primary hover:underline"
              >
                {customSlugOpen ? 'Dùng tự động' : 'Tùy chỉnh URL'}
              </button>
            </div>
          </div>

          {customSlugOpen ? (
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">
                Slug URL tùy chỉnh
              </label>
              <Input
                value={prodSlug}
                onChange={(e) => setProdSlug(e.target.value)}
                placeholder="ao-polo-det-kim-navy"
              />
            </div>
          ) : null}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">Danh mục cửa hàng</label>
              <select
                value={prodCategoryId || categories[0]?.id || ''}
                onChange={(e) => {
                  const nextCatId = e.target.value;
                  setProdCategoryId(nextCatId);
                  if (!garmentManual) {
                    const catName = categories.find((c) => c.id === nextCatId)?.name;
                    const inferred = inferGarmentCategory(prodName, catName);
                    applyGarmentSelection(inferred.category, false, inferred.matched);
                  }
                }}
                className="min-h-11 w-full rounded-md border border-border bg-surface px-3 text-sm text-foreground"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">Trạng thái bán</label>
              <select
                value={prodStatus}
                onChange={(e) => setProdStatus(e.target.value as 'ACTIVE' | 'DRAFT')}
                className="min-h-11 w-full rounded-md border border-border bg-surface px-3 text-sm text-foreground"
              >
                <option value="ACTIVE">Đang bán (ACTIVE)</option>
                <option value="DRAFT">Bản nháp (DRAFT)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-foreground">Mô tả ngắn</label>
            <Input
              value={prodDesc}
              onChange={(e) => setProdDesc(e.target.value)}
              placeholder="Chất liệu, phom dáng, dịp mặc phù hợp..."
            />
          </div>

          <ImageDropzone
            tenantId={session.tenantId}
            accessToken={session.accessToken}
            value={prodImageUrl}
            metrics={prodImageMetrics}
            onChange={(url, metrics) => {
              setProdImageUrl(url);
              setProdImageMetrics(metrics ?? null);
            }}
          />

          {/* Auto-detected Vietnamese Garment Group Pills */}
          <div className="space-y-2 rounded-lg border border-border bg-surface-subtle p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-foreground">
                Phân loại cho AI thử đồ &amp; phối đồ
              </span>
              <span className="font-mono text-[11px] text-accent">
                {garmentManual
                  ? 'Đã chọn tay'
                  : garmentAutoMatched
                    ? 'Tự nhận diện theo tên/danh mục'
                    : 'Mặc định'}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {GARMENT_GROUP_OPTIONS.map((opt) => {
                const active = prodGarmentCat === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => applyGarmentSelection(opt.value, true)}
                    className={`flex flex-col items-start rounded-md border px-2.5 py-2 text-left transition-colors ${
                      active
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border bg-surface text-foreground hover:border-primary'
                    }`}
                  >
                    <span className="text-xs font-semibold">{opt.label}</span>
                    <span
                      className={`text-[10px] ${
                        active ? 'text-primary-foreground/80' : 'text-muted-foreground'
                      }`}
                    >
                      {opt.hint}
                    </span>
                  </button>
                );
              })}
            </div>
            <label className="flex cursor-pointer items-center gap-2 pt-1 text-xs font-medium text-foreground">
              <input
                type="checkbox"
                checked={prodSupportsTryon}
                onChange={(e) => setProdSupportsTryon(e.target.checked)}
                className="h-4 w-4 accent-primary"
              />
              <span>Hiển thị nút Thử đồ ảo (AR / VTON) trên trang sản phẩm</span>
            </label>
          </div>

          {/* Shopify / Shopee-style Color x Size Variant Matrix */}
          <div className="space-y-3 rounded-lg border border-border bg-surface-subtle p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-foreground">
                Phân loại Màu × Size &amp; Mã SKU tự động
              </span>
              <span className="font-mono text-[11px] text-accent">
                {matrixRows.length} biến thể SKU
              </span>
            </div>

            {/* Colors */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-medium text-muted-foreground">
                Chọn màu sắc (có thể chọn nhiều)
              </label>
              <div className="flex flex-wrap items-center gap-1.5">
                {PRESET_COLORS.map((c) => {
                  const active = matrixColors.includes(c.name);
                  return (
                    <button
                      key={c.name}
                      type="button"
                      onClick={() => toggleMatrixColor(c.name)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs transition-colors ${
                        active
                          ? 'bg-primary font-medium text-primary-foreground'
                          : 'border border-border bg-surface text-foreground hover:border-primary'
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full border border-border"
                        style={{ backgroundColor: c.hex }}
                      />
                      <span>{c.name}</span>
                    </button>
                  );
                })}
                {matrixColors
                  .filter((name) => !PRESET_COLORS.some((p) => p.name === name))
                  .map((custom) => (
                    <button
                      key={custom}
                      type="button"
                      onClick={() => toggleMatrixColor(custom)}
                      className="rounded-full bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground"
                    >
                      {custom} ×
                    </button>
                  ))}
              </div>
              <div className="flex gap-2 pt-1">
                <Input
                  value={customColorInput}
                  onChange={(e) => setCustomColorInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCustomColor();
                    }
                  }}
                  placeholder="Thêm màu khác (VD: Xanh rêu, Đỏ đô)..."
                  className="h-9 text-xs"
                />
                <Button type="button" variant="outline" size="sm" onClick={handleAddCustomColor}>
                  + Màu
                </Button>
              </div>
            </div>

            {/* Sizes */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-medium text-muted-foreground">
                Chọn kích cỡ (Size)
              </label>
              <div className="flex flex-wrap gap-1.5">
                {PRESET_SIZES.map((sz) => {
                  const active = matrixSizes.includes(sz);
                  return (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => toggleMatrixSize(sz)}
                      className={`h-8 min-w-10 rounded-md px-2.5 font-mono text-xs transition-colors ${
                        active
                          ? 'bg-primary font-semibold text-primary-foreground'
                          : 'border border-border bg-surface text-foreground hover:border-primary'
                      }`}
                    >
                      {sz}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Default Price & Stock */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                  Giá bán chung (VNĐ)
                </label>
                <Input
                  required
                  type="number"
                  min={1000}
                  value={prodPrice}
                  onChange={(e) => setProdPrice(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                  Tồn đầu mỗi SKU
                </label>
                <Input
                  required
                  type="number"
                  min={0}
                  value={prodQty}
                  onChange={(e) => setProdQty(e.target.value)}
                />
              </div>
            </div>

            {/* Generated Variant Matrix Preview Table */}
            <div className="max-h-44 overflow-y-auto rounded-md border border-border bg-surface">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 border-b border-border bg-surface-subtle font-mono text-[10px] uppercase text-muted-foreground">
                  <tr>
                    <th className="px-2.5 py-1.5">Màu / Size</th>
                    <th className="px-2 py-1.5">Mã SKU (tự sinh)</th>
                    <th className="px-2 py-1.5">Giá</th>
                    <th className="px-2 py-1.5">Tồn</th>
                    <th className="px-2 py-1.5" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {matrixRows.map((row) => (
                    <tr key={row.key}>
                      <td className="whitespace-nowrap px-2.5 py-1.5 font-medium text-foreground">
                        {row.colorName} / {row.size}
                      </td>
                      <td className="px-2 py-1">
                        <input
                          type="text"
                          value={row.sku}
                          onChange={(e) =>
                            setVariantOverrides((prev) => ({
                              ...prev,
                              [row.key]: { ...prev[row.key], sku: e.target.value.toUpperCase() },
                            }))
                          }
                          className="w-full min-w-[125px] rounded border border-border bg-surface-subtle px-1.5 py-1 font-mono text-[11px] text-foreground"
                        />
                      </td>
                      <td className="px-2 py-1">
                        <input
                          type="number"
                          min={1000}
                          value={row.priceVnd}
                          onChange={(e) =>
                            setVariantOverrides((prev) => ({
                              ...prev,
                              [row.key]: { ...prev[row.key], priceVnd: e.target.value },
                            }))
                          }
                          className="w-20 rounded border border-border bg-surface-subtle px-1.5 py-1 font-mono text-[11px] text-foreground"
                        />
                      </td>
                      <td className="px-2 py-1">
                        <input
                          type="number"
                          min={0}
                          value={row.onHandQty}
                          onChange={(e) =>
                            setVariantOverrides((prev) => ({
                              ...prev,
                              [row.key]: { ...prev[row.key], onHandQty: e.target.value },
                            }))
                          }
                          className="w-14 rounded border border-border bg-surface-subtle px-1.5 py-1 font-mono text-[11px] text-foreground"
                        />
                      </td>
                      <td className="px-1.5 py-1 text-right">
                        {matrixRows.length > 1 ? (
                          <button
                            type="button"
                            title="Bỏ tổ hợp này"
                            onClick={() =>
                              setVariantOverrides((prev) => ({
                                ...prev,
                                [row.key]: { ...prev[row.key], excluded: true },
                              }))
                            }
                            className="px-1 text-muted-foreground hover:text-danger"
                          >
                            ×
                          </button>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Hủy
            </Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'Đang lưu...' : `Tạo sản phẩm (${matrixRows.length} SKU)`}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Product Modal */}
      <Modal
        open={Boolean(editProduct)}
        onClose={() => setEditProduct(null)}
        title={`Chỉnh sửa sản phẩm — ${editProduct?.name ?? ''}`}
        description="Cập nhật tên, slug URL, danh mục, trạng thái bán và cờ supports_tryon."
      >
        <form onSubmit={(e) => void handleUpdateProduct(e)} className="space-y-3.5">
          {formError ? <p className="text-xs text-danger">{formError}</p> : null}
          <div>
            <label className="mb-1 block text-xs font-medium text-foreground">Tên sản phẩm</label>
            <Input required value={editName} onChange={(e) => setEditName(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">Slug URL</label>
              <Input required value={editSlug} onChange={(e) => setEditSlug(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">Danh mục</label>
              <select
                value={editCategoryId}
                onChange={(e) => setEditCategoryId(e.target.value)}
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

          <div>
            <label className="mb-1 block text-xs font-medium text-foreground">Mô tả</label>
            <Input value={editDesc} onChange={(e) => setEditDesc(e.target.value)} />
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-medium text-foreground">
              Phân loại cho AI thử đồ &amp; phối đồ
            </label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {GARMENT_GROUP_OPTIONS.map((opt) => {
                const active = editGarmentCat === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      setEditGarmentCat(opt.value);
                      setEditSupportsTryon(opt.supportsTryon);
                    }}
                    className={`flex flex-col items-start rounded-md border px-2.5 py-2 text-left transition-colors ${
                      active
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border bg-surface text-foreground hover:border-primary'
                    }`}
                  >
                    <span className="text-xs font-semibold">{opt.label}</span>
                    <span
                      className={`text-[10px] ${
                        active ? 'text-primary-foreground/80' : 'text-muted-foreground'
                      }`}
                    >
                      {opt.hint}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-foreground">Trạng thái</label>
            <select
              value={editStatus}
              onChange={(e) =>
                setEditStatus(
                  e.target.value as 'DRAFT' | 'VALIDATING_MEDIA' | 'ACTIVE' | 'HIDDEN' | 'DISCONTINUED',
                )
              }
              className="min-h-11 w-full rounded-md border border-border bg-surface px-3 text-sm text-foreground"
            >
              <option value="ACTIVE">Đang bán (ACTIVE)</option>
              <option value="DRAFT">Bản nháp (DRAFT)</option>
              <option value="HIDDEN">Tạm ẩn (HIDDEN)</option>
              <option value="DISCONTINUED">Ngừng bán (DISCONTINUED)</option>
            </select>
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-foreground">
            <input
              type="checkbox"
              checked={editSupportsTryon}
              onChange={(e) => setEditSupportsTryon(e.target.checked)}
              className="h-4 w-4 accent-primary"
            />
            <span>Hiển thị nút Thử đồ ảo (AR / VTON) trên trang sản phẩm</span>
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setEditProduct(null)}>
              Hủy
            </Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Product Confirmation Modal */}
      <Modal
        open={Boolean(deleteProductTarget)}
        onClose={() => setDeleteProductTarget(null)}
        title={`Xác nhận xóa — ${deleteProductTarget?.name ?? ''}`}
        description="Nếu sản phẩm chưa phát sinh đơn hàng/nhật ký kho, hệ thống sẽ xóa vĩnh viễn. Nếu đã có đơn hàng, sản phẩm sẽ được chuyển an toàn sang Ngừng bán (DISCONTINUED)."
      >
        <div className="space-y-4">
          {formError ? <p className="text-xs text-danger">{formError}</p> : null}
          <div className="rounded-md border border-border bg-surface-subtle p-3 text-xs text-muted-foreground">
            Sản phẩm: <strong className="text-foreground">{deleteProductTarget?.name}</strong> (
            {deleteProductTarget?.variants.length ?? 0} biến thể SKU)
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setDeleteProductTarget(null)}>
              Hủy
            </Button>
            <Button
              variant="primary"
              className="bg-danger text-primary-foreground hover:opacity-90"
              disabled={saving}
              onClick={() => void handleConfirmDeleteProduct()}
            >
              {saving ? 'Đang xử lý...' : 'Xác nhận xóa'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Category Manager Modal (Create + Delete empty categories) */}
      <Modal
        open={categoryOpen}
        onClose={() => setCategoryOpen(false)}
        title="Quản lý Danh mục (tối đa 2 cấp)"
      >
        <div className="space-y-5">
          <form onSubmit={(e) => void handleCreateCategory(e)} className="space-y-3">
            {formError ? <p className="text-xs text-danger">{formError}</p> : null}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-foreground">Tên danh mục</label>
                <Input
                  required
                  value={catName}
                  onChange={(e) => {
                    const next = e.target.value;
                    setCatName(next);
                    if (!catSlugManual) setCatSlug(slugifyVietnamese(next));
                  }}
                  placeholder="VD: Giày dép"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-foreground">Slug</label>
                <Input
                  required
                  value={catSlug}
                  onChange={(e) => {
                    setCatSlugManual(true);
                    setCatSlug(e.target.value);
                  }}
                  placeholder="giay-dep"
                />
              </div>
            </div>
            <div className="flex justify-end">
              <Button type="submit" variant="primary" size="sm" disabled={saving}>
                + Thêm danh mục
              </Button>
            </div>
          </form>

          <div className="border-t border-border pt-3">
            <h3 className="mb-2 text-xs font-semibold uppercase text-muted-foreground">
              Danh mục hiện có ({categories.length})
            </h3>
            <div className="max-h-52 divide-y divide-border overflow-y-auto rounded-md border border-border">
              {categories.map((cat) => (
                <div key={cat.id} className="flex items-center justify-between px-3 py-2 text-xs">
                  <div>
                    <p className="font-medium text-foreground">{cat.name}</p>
                    <p className="font-mono text-[11px] text-muted-foreground">{cat.slug}</p>
                  </div>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleDeleteCategory(cat)}
                    className="rounded-sm border border-danger/30 px-2 py-1 text-danger hover:bg-danger/10"
                  >
                    Xóa
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </Modal>

      {/* Add Variant Modal (Auto-SKU when left blank) */}
      <Modal
        open={variantOpen}
        onClose={() => setVariantOpen(false)}
        title={`Thêm biến thể SKU — ${selectedProduct?.name ?? ''}`}
        description="Bỏ trống Mã SKU để hệ thống tự sinh theo chuẩn {Shop}-{SP}-{Màu}-{Size}."
      >
        <form onSubmit={(e) => void handleAddVariant(e)} className="space-y-3.5">
          {formError ? <p className="text-xs text-danger">{formError}</p> : null}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">Màu sắc</label>
              <Input required value={varColor} onChange={(e) => setVarColor(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">
                Mã SKU (tùy chọn — để trống tự sinh)
              </label>
              <Input
                value={varSku}
                onChange={(e) => setVarSku(e.target.value)}
                placeholder={generateFashionSku(
                  session.tenantSlug,
                  selectedProduct?.name ?? 'SP',
                  varColor,
                  varSize,
                )}
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">Size</label>
              <Input required value={varSize} onChange={(e) => setVarSize(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">Giá (VNĐ)</label>
              <Input
                required
                type="number"
                min={1000}
                value={varPrice}
                onChange={(e) => setVarPrice(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">Tồn kho</label>
              <Input
                required
                type="number"
                min={0}
                value={varQty}
                onChange={(e) => setVarQty(e.target.value)}
              />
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

      {/* Edit Variant Modal */}
      <Modal
        open={Boolean(editVariantTarget)}
        onClose={() => setEditVariantTarget(null)}
        title={`Chỉnh sửa SKU — ${editVariantTarget?.sku ?? ''}`}
        description="Lưu ý: số lượng tồn kho được điều chỉnh qua phiếu nhập/xuất bất biến ở mục Kho & Nhân viên."
      >
        <form onSubmit={(e) => void handleUpdateVariant(e)} className="space-y-3.5">
          {formError ? <p className="text-xs text-danger">{formError}</p> : null}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">Mã SKU</label>
              <Input required value={varSku} onChange={(e) => setVarSku(e.target.value)} />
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
              <Input
                required
                type="number"
                min={1000}
                value={varPrice}
                onChange={(e) => setVarPrice(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">Ngưỡng tồn thấp</label>
              <Input
                required
                type="number"
                min={0}
                value={varLowStock}
                onChange={(e) => setVarLowStock(e.target.value)}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setEditVariantTarget(null)}>
              Hủy
            </Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'Đang lưu...' : 'Lưu thay đổi SKU'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Upload / Re-inspect Image Modal (Drag & Drop + Auto Metrics) */}
      <Modal
        open={imageModalOpen}
        onClose={() => setImageModalOpen(false)}
        title={`Tải ảnh & Kiểm định — ${selectedProduct?.name ?? ''}`}
        description="Kéo thả ảnh từ thư mục máy tính — hệ thống tự đo độ nét Laplacian (≥ 80) và độ sáng Y/V [55–220]."
      >
        <form onSubmit={(e) => void handleAddProductImage(e)} className="space-y-3.5">
          {formError ? <p className="text-xs text-danger">{formError}</p> : null}
          <ImageDropzone
            tenantId={session.tenantId}
            accessToken={session.accessToken}
            value={imgPath}
            metrics={{
              laplacianScore: Number(imgLaplacian) || null,
              brightnessYv: Number(imgBrightness) || null,
              poseOk: imgPoseOk,
            }}
            onChange={(url, metrics) => {
              setImgPath(url);
              if (metrics) {
                setImgLaplacian(String(metrics.laplacianScore));
                setImgBrightness(String(metrics.brightnessYv));
                setImgPoseOk(metrics.poseOk);
              }
            }}
          />
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">
                Laplacian Blur (≥ 80)
              </label>
              <Input
                type="number"
                step="0.1"
                value={imgLaplacian}
                onChange={(e) => setImgLaplacian(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">
                Độ sáng Y/V [55–220]
              </label>
              <Input
                type="number"
                step="0.1"
                value={imgBrightness}
                onChange={(e) => setImgBrightness(e.target.value)}
              />
            </div>
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-foreground">
            <input
              type="checkbox"
              checked={imgPoseOk}
              onChange={(e) => setImgPoseOk(e.target.checked)}
              className="h-4 w-4 accent-primary"
            />
            <span>Khung khớp MediaPipe Pose hợp lệ (`pose_ok = true`)</span>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setImageModalOpen(false)}>
              Hủy
            </Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'Đang lưu...' : 'Lưu ảnh & Kiểm định'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
