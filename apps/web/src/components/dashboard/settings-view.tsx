'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { FileText, Palette, QrCode, RefreshCcw, Trash2, Upload } from 'lucide-react';
import { Badge, Button, Card, ErrorFallbackState, Input, Skeleton } from '@/components/ui';
import { merchantFetch } from './dashboard-api';
import { useDashboardSession } from './dashboard-context';
import { ImageDropzone } from './image-dropzone';

interface SettingsResponse {
  tenant: {
    id: string;
    slug: string;
    name: string;
    themeConfig: Record<string, string | undefined>;
    bankCode: string | null;
    bankAccountNo: string | null;
    bankAccountName: string | null;
    contactPhone: string | null;
    contactEmail: string | null;
  };
  knowledgeDocuments: Array<{
    id: string;
    fileName: string;
    mimeType: string;
    pageCount: number;
    chunkCount: number;
    status: string;
    createdAt: string;
  }>;
}

export function SettingsView() {
  const session = useDashboardSession();
  const [data, setData] = useState<SettingsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Theme JSONB fields
  const [shopName, setShopName] = useState('');
  const [colorPrimary, setColorPrimary] = useState('#18181B');
  const [colorAccent, setColorAccent] = useState('#0F766E');
  const [colorSurface, setColorSurface] = useState('#FFFFFF');
  const [logoUrl, setLogoUrl] = useState('');
  const [bannerUrl, setBannerUrl] = useState('');
  const [heroTitle, setHeroTitle] = useState('');

  // VietQR / SePay fields
  const [bankCode, setBankCode] = useState('MB');
  const [bankAccountNo, setBankAccountNo] = useState('');
  const [bankAccountName, setBankAccountName] = useState('');

  // PDF RAG Upload state
  const [docName, setDocName] = useState('chinh_sach_cua_hang.pdf');
  const [docPages, setDocPages] = useState('2');
  const [docText, setDocText] = useState('');
  const [ragError, setRagError] = useState<string | null>(null);
  const [uploadingDoc, setUploadingDoc] = useState(false);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await merchantFetch<SettingsResponse>('/merchant/settings', {
        tenantId: session.tenantId,
        accessToken: session.accessToken,
      });
      setData(res);
      setShopName(res.tenant.name);
      setColorPrimary(res.tenant.themeConfig?.color_primary ?? '#18181B');
      setColorAccent(res.tenant.themeConfig?.color_accent ?? '#0F766E');
      setColorSurface(res.tenant.themeConfig?.color_surface ?? '#FFFFFF');
      setLogoUrl(res.tenant.themeConfig?.logo_url ?? '');
      setBannerUrl(res.tenant.themeConfig?.banner_url ?? '');
      setHeroTitle(res.tenant.themeConfig?.hero_title ?? '');
      setBankCode(res.tenant.bankCode ?? 'MB');
      setBankAccountNo(res.tenant.bankAccountNo ?? '');
      setBankAccountName(res.tenant.bankAccountName ?? '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải cấu hình cửa hàng.');
    } finally {
      setLoading(false);
    }
  }, [session.tenantId, session.accessToken]);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  async function handleSaveSettings(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setNotice(null);
    setError(null);
    try {
      await merchantFetch('/merchant/settings', {
        tenantId: session.tenantId,
        accessToken: session.accessToken,
        actorId: session.actorId,
        method: 'PATCH',
        body: {
          name: shopName.trim(),
          themeConfig: {
            color_primary: colorPrimary,
            color_accent: colorAccent,
            color_surface: colorSurface,
            mode: colorSurface.toLowerCase() === '#111827' ? 'dark' : 'light',
            logo_url: logoUrl.trim(),
            banner_url: bannerUrl.trim(),
            ...(heroTitle.trim() ? { hero_title: heroTitle.trim() } : {}),
          },
          bankCode: bankCode.trim(),
          bankAccountNo: bankAccountNo.trim(),
          bankAccountName: bankAccountName.trim(),
        },
      });
      session.updateShopMeta({ name: shopName.trim() });
      setNotice('Đã lưu cấu hình Theme JSONB & VietQR vào PostgreSQL (FORCE RLS).');
      await loadSettings();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể lưu cấu hình.');
    } finally {
      setSaving(false);
    }
  }

  async function handleUploadKnowledge(event: FormEvent) {
    event.preventDefault();
    setUploadingDoc(true);
    setRagError(null);
    try {
      await merchantFetch('/merchant/knowledge', {
        tenantId: session.tenantId,
        accessToken: session.accessToken,
        actorId: session.actorId,
        method: 'POST',
        body: {
          fileName: docName.trim(),
          mimeType: docName.endsWith('.md') ? 'text/markdown' : 'application/pdf',
          pageCount: Number(docPages) || 1,
          extractedText: docText,
        },
      });
      setDocText('');
      setNotice('Đã nạp tài liệu tri thức RAG & chia chunk thành công.');
      await loadSettings();
    } catch (err) {
      setRagError(err instanceof Error ? err.message : 'Tải lên tài liệu thất bại.');
    } finally {
      setUploadingDoc(false);
    }
  }

  async function handleDeleteDoc(docId: string) {
    try {
      await merchantFetch(`/merchant/knowledge/${docId}`, {
        tenantId: session.tenantId,
        accessToken: session.accessToken,
        method: 'DELETE',
      });
      await loadSettings();
    } catch (err) {
      setRagError(err instanceof Error ? err.message : 'Không thể xóa tài liệu.');
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  if (error && !data) {
    return (
      <ErrorFallbackState
        code="SETTINGS_LOAD_FAILED"
        title="Không thể tải cài đặt cửa hàng"
        description={error}
        action={
          <Button variant="outline" size="sm" onClick={() => void loadSettings()}>
            <RefreshCcw className="h-4 w-4" />
            <span>Thử lại</span>
          </Button>
        }
      />
    );
  }

  const isDarkPreview = colorSurface.toLowerCase() === '#111827' || colorSurface.toLowerCase() === '#18181b';

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2 border-b border-border pb-5">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Cài đặt Giao diện (Theme JSONB), VietQR &amp; Tài liệu PDF RAG
        </h1>
        <p className="text-sm text-muted-foreground">
          Tùy biến động `--color-primary`, `--color-accent`, `--color-surface` cho Storefront mà
          không cần sửa mã nguồn (`DESIGN.md` v2.0)
        </p>
      </header>

      {notice ? (
        <div className="rounded-md border border-success/40 bg-surface-subtle px-4 py-3 text-sm text-foreground">
          {notice}
        </div>
      ) : null}

      {/* Form: Theme JSONB + Live Preview + VietQR */}
      <form onSubmit={(e) => void handleSaveSettings(e)} className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="space-y-5 p-6 lg:col-span-7">
          <div className="flex items-center gap-2 border-b border-border pb-3">
            <Palette className="h-5 w-5 text-accent" />
            <h2 className="text-base font-semibold text-foreground">
              Tùy chỉnh Theme Storefront (`tenants.theme_config`)
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">Tên cửa hàng</label>
              <Input required value={shopName} onChange={(e) => setShopName(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">Chế độ nền nhanh</label>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setColorPrimary('#18181B');
                    setColorAccent('#0F766E');
                    setColorSurface('#FFFFFF');
                  }}
                >
                  Trung tính sáng
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setColorPrimary('#18181B');
                    setColorAccent('#B91C1C');
                    setColorSurface('#111827');
                  }}
                >
                  Tối cá tính
                </Button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block font-mono text-xs text-muted-foreground">
                --color-primary
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={colorPrimary}
                  onChange={(e) => setColorPrimary(e.target.value)}
                  className="h-11 w-12 cursor-pointer rounded border border-border bg-surface p-1"
                />
                <Input value={colorPrimary} onChange={(e) => setColorPrimary(e.target.value)} />
              </div>
            </div>
            <div>
              <label className="mb-1 block font-mono text-xs text-muted-foreground">
                --color-accent (AI/AR)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={colorAccent}
                  onChange={(e) => setColorAccent(e.target.value)}
                  className="h-11 w-12 cursor-pointer rounded border border-border bg-surface p-1"
                />
                <Input value={colorAccent} onChange={(e) => setColorAccent(e.target.value)} />
              </div>
            </div>
            <div>
              <label className="mb-1 block font-mono text-xs text-muted-foreground">
                --color-surface
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={colorSurface}
                  onChange={(e) => setColorSurface(e.target.value)}
                  className="h-11 w-12 cursor-pointer rounded border border-border bg-surface p-1"
                />
                <Input value={colorSurface} onChange={(e) => setColorSurface(e.target.value)} />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4">
            <ImageDropzone
              tenantId={session.tenantId}
              accessToken={session.accessToken}
              value={logoUrl}
              label="Logo cửa hàng"
              hint="JPG, PNG hoặc WebP · Khuyên dùng ảnh vuông hoặc ngang nền trong suốt"
              showQualityMetrics={false}
              previewClassName="h-16 w-16"
              onChange={(url) => setLogoUrl(url)}
            />
            <ImageDropzone
              tenantId={session.tenantId}
              accessToken={session.accessToken}
              value={bannerUrl}
              label="Ảnh Banner Hero Storefront"
              hint="JPG, PNG hoặc WebP · Khuyên dùng ảnh ngang tỷ lệ 16:9 / editorial"
              showQualityMetrics={false}
              previewClassName="h-16 w-28"
              onChange={(url) => setBannerUrl(url)}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-foreground">Tiêu đề Hero Storefront</label>
            <Input
              value={heroTitle}
              onChange={(e) => setHeroTitle(e.target.value)}
              placeholder="Tối giản cho ngày làm việc."
            />
          </div>

          {/* VietQR / SePay Section */}
          <div className="border-t border-border pt-5">
            <div className="mb-3 flex items-center gap-2">
              <QrCode className="h-5 w-5 text-accent" />
              <h3 className="text-sm font-semibold text-foreground">
                Tài khoản nhận thanh toán VietQR / SePay (SVG-first)
              </h3>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-foreground">Mã ngân hàng</label>
                <Input value={bankCode} onChange={(e) => setBankCode(e.target.value)} placeholder="MB / VCB" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-foreground">Số tài khoản</label>
                <Input
                  value={bankAccountNo}
                  onChange={(e) => setBankAccountNo(e.target.value)}
                  placeholder="0900000001"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-foreground">Chủ tài khoản</label>
                <Input
                  value={bankAccountName}
                  onChange={(e) => setBankAccountName(e.target.value)}
                  placeholder="URBAN BASIC STUDIO"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'Đang lưu...' : 'Lưu cài đặt cửa hàng'}
            </Button>
          </div>
        </Card>

        {/* Live Storefront Mini Preview */}
        <Card className="flex flex-col gap-4 p-6 lg:col-span-5">
          <h2 className="text-base font-semibold text-foreground">Xem trước Storefront trực tiếp</h2>
          <div
            style={{
              backgroundColor: colorSurface,
              color: isDarkPreview ? '#F9FAFB' : '#18181B',
            }}
            className="flex flex-col gap-4 rounded-lg border border-border p-5 transition-colors"
          >
            <div className="flex items-center justify-between border-b border-border/50 pb-3">
              <div className="flex items-center gap-2">
                {logoUrl.trim() ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={logoUrl.trim()}
                    alt="Logo cửa hàng"
                    className="h-7 w-7 rounded-sm border border-border/50 bg-surface object-contain"
                  />
                ) : null}
                <span className="font-display text-sm font-bold uppercase tracking-tight">
                  {shopName || 'MY SHOP'}
                </span>
              </div>
              <span
                style={{ backgroundColor: colorAccent, color: '#FFFFFF' }}
                className="rounded-[4px] px-2 py-0.5 font-mono text-[11px]"
              >
                AR Ready
              </span>
            </div>
            {bannerUrl.trim() ? (
              <div className="overflow-hidden rounded-md border border-border/40">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={bannerUrl.trim()}
                  alt="Xem trước Banner Hero"
                  className="h-32 w-full object-cover"
                />
              </div>
            ) : null}
            <div className="space-y-2 py-2">
              <p className="text-lg font-semibold leading-snug">
                {heroTitle || 'Tối giản cho ngày làm việc.'}
              </p>
              <p className="text-xs opacity-75">
                Màu chủ đạo, màu nhấn AI/AR và màu nền sẽ được áp dụng trực tiếp vào Storefront.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span
                style={{ backgroundColor: colorPrimary, color: '#FFFFFF' }}
                className="rounded-md px-4 py-2 text-xs font-medium"
              >
                Khám phá BST mới
              </span>
              <span style={{ color: colorAccent }} className="text-xs font-medium underline">
                Thử đồ AR ngay
              </span>
            </div>
          </div>
          <p className="font-mono text-xs text-muted-foreground">
            Áp dụng chuẩn VietQR Quicklink SVG-first (img.vietqr.io/...svg) — 0 gọi endpoint v2/generate cũ.
          </p>
        </Card>
      </form>

      {/* Knowledge PDF RAG Manager */}
      <Card className="space-y-5 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-accent" />
            <h2 className="text-base font-semibold text-foreground">
              Tài liệu tri thức PDF / Markdown cho AI Stylist (Hybrid RAG)
            </h2>
          </div>
          <Badge variant="outline">Chặn PDF scan → HTTP 422</Badge>
        </div>

        <form onSubmit={(e) => void handleUploadKnowledge(e)} className="space-y-3">
          {ragError ? (
            <div className="rounded-md border border-danger/40 bg-surface-subtle px-3.5 py-2.5 text-xs text-danger">
              {ragError}
            </div>
          ) : null}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-foreground">Tên tệp PDF / MD</label>
              <Input required value={docName} onChange={(e) => setDocName(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">Số trang</label>
              <Input type="number" min={1} value={docPages} onChange={(e) => setDocPages(e.target.value)} />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-foreground">
              Lớp văn bản trích xuất (để trống để test chặn PDF scan 422)
            </label>
            <textarea
              rows={3}
              value={docText}
              onChange={(e) => setDocText(e.target.value)}
              placeholder="VD: Chính sách đổi size miễn phí trong 7 ngày, miễn phí giao hàng cho đơn từ 500.000đ..."
              className="w-full rounded-md border border-border bg-surface p-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            />
          </div>
          <Button type="submit" variant="outline" disabled={uploadingDoc}>
            <Upload className="h-4 w-4 text-accent" />
            <span>{uploadingDoc ? 'Đang lập chỉ mục...' : 'Tải lên & Chia chunk RAG'}</span>
          </Button>
        </form>

        <div className="divide-y divide-border rounded-md border border-border">
          {(data?.knowledgeDocuments ?? []).map((doc) => (
            <div
              key={doc.id}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
            >
              <div>
                <p className="font-mono text-xs font-semibold text-foreground">{doc.fileName}</p>
                <p className="text-xs text-muted-foreground">
                  {doc.pageCount} trang · {doc.chunkCount} chunks
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={doc.status === 'READY' ? 'success' : 'warning'}>{doc.status}</Badge>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Xóa ${doc.fileName}`}
                  onClick={() => void handleDeleteDoc(doc.id)}
                >
                  <Trash2 className="h-4 w-4 text-danger" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
