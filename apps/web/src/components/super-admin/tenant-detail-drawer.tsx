'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Download,
  FileCode2,
  History,
  KeyRound,
  LayoutGrid,
  Loader2,
  Palette,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  FALLBACK_AUDIT_LOGS,
  SuperAdminApiError,
  fetchTenantDetail,
  patchTenantThemeAdmin,
  resetTenantOwnerPasswordAdmin,
  type SuperAdminTenantItem,
  type TenantDetailData,
} from './super-admin-api';

type DrawerTab = 'overview' | 'theme' | 'account' | 'history';
type ThemeMode = 'css_file' | 'quick_tokens';

interface TenantDetailDrawerProps {
  tenant: SuperAdminTenantItem | null;
  isPreviewMode: boolean;
  onClose: () => void;
  onFeedback: (feedback: { kind: 'ok' | 'err'; text: string }) => void;
}

function relativeLuminance(hex: string): number {
  if (!/^#[0-9A-Fa-f]{6}$/.test(hex)) return 0;
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const toLinear = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function computeContrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

function buildStarterCss(detail: TenantDetailData): string {
  return [
    `/* Custom CSS riêng cho cửa hàng: ${detail.name} (/s/${detail.slug}) */`,
    `/* Áp dụng cô lập cho Storefront của đúng cửa hàng này — tối đa 32KB */`,
    ``,
    `:root {`,
    `  --color-primary: ${detail.themeConfig.colorPrimary};`,
    `  --color-accent: ${detail.themeConfig.colorAccent};`,
    `  --color-surface: ${detail.themeConfig.colorSurface};`,
    `}`,
    ``,
    `/* Ví dụ tùy chỉnh thêm nút CTA & thẻ sản phẩm */`,
    `[data-storefront-slug="${detail.slug}"] button.cta-primary {`,
    `  letter-spacing: 0.02em;`,
    `  border-radius: 6px;`,
    `}`,
    ``,
  ].join('\n');
}

function downloadTextFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/css;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function buildFallbackDetail(tenant: SuperAdminTenantItem): TenantDetailData {
  const isPro = tenant.planCode === 'PRO';
  return {
    id: tenant.id,
    slug: tenant.slug,
    name: tenant.name,
    status: tenant.status,
    orderPrefix: tenant.orderPrefix,
    contactEmail: tenant.contactEmail,
    contactPhone: '0901234567',
    suspendedReason: tenant.suspendedReason,
    createdAt: tenant.createdAt,
    vietqrConfigured: isPro,
    bankCode: isPro ? 'MB' : null,
    maskedBankAccount: isPro ? '****8888' : null,
    themeConfig: {
      colorPrimary: '#18181B',
      colorAccent: '#0F766E',
      colorSurface: '#FFFFFF',
      fontFamily: 'Be Vietnam Pro',
      heroHeadline: '',
      bannerUrl: '',
      logoUrl: '',
      customCss: '',
      customCssFilename: '',
    },
    plan: {
      code: tenant.planCode,
      name: tenant.planName,
      maxProducts: isPro ? 500 : 50,
      maxStaff: isPro ? 10 : 2,
      maxVtonMonthly: tenant.usage.maxVtonMonthly,
      maxGpuSeconds: tenant.usage.maxGpuSeconds,
      maxLlmTokens: tenant.usage.maxLlmTokens,
    },
    subscription: tenant.subscription,
    usage: {
      productCount: isPro ? 24 : 8,
      staffCount: isPro ? 3 : 1,
      vtonUsed: tenant.usage.vtonUsed,
      gpuSecondsUsed: tenant.usage.gpuSecondsUsed,
      llmTokensUsed: tenant.usage.llmTokensUsed,
    },
    owner: {
      id: `owner-${tenant.slug}`,
      email: tenant.contactEmail ?? `admin@${tenant.slug}.local`,
      fullName: `Chủ shop ${tenant.name}`,
      phone: '0901234567',
    },
    recentAuditLogs: FALLBACK_AUDIT_LOGS.filter((l) => l.tenantSlug === tenant.slug).map((l) => ({
      id: l.id,
      action: l.action,
      actorRole: l.actorRole,
      reason: l.reason,
      createdAt: l.createdAt,
    })),
  };
}

export function TenantDetailDrawer({
  tenant,
  isPreviewMode,
  onClose,
  onFeedback,
}: TenantDetailDrawerProps) {
  const [activeTab, setActiveTab] = useState<DrawerTab>('overview');
  const [themeMode, setThemeMode] = useState<ThemeMode>('css_file');
  const [loading, setLoading] = useState(false);
  const [detailData, setDetailData] = useState<TenantDetailData | null>(null);

  // Theme & Custom CSS state
  const [themePrimary, setThemePrimary] = useState('#18181B');
  const [themeAccent, setThemeAccent] = useState('#0F766E');
  const [themeSurface, setThemeSurface] = useState('#FFFFFF');
  const [themeFont, setThemeFont] = useState<'Be Vietnam Pro' | 'Inter' | 'Space Grotesk'>(
    'Be Vietnam Pro',
  );
  const [themeHeroHeadline, setThemeHeroHeadline] = useState('');
  const [themeBannerUrl, setThemeBannerUrl] = useState('');
  const [themeLogoUrl, setThemeLogoUrl] = useState('');
  const [customCss, setCustomCss] = useState('');
  const [customCssFilename, setCustomCssFilename] = useState('');
  const [themeReason, setThemeReason] = useState('');
  const [themeSubmitting, setThemeSubmitting] = useState(false);

  // Account reset state
  const [resetPassValue, setResetPassValue] = useState('');
  const [resetPassReason, setResetPassReason] = useState('');
  const [resetSubmitting, setResetSubmitting] = useState(false);
  const [resetHandoff, setResetHandoff] = useState<{
    slug: string;
    email: string;
    password: string;
  } | null>(null);
  const [copiedReset, setCopiedReset] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  function hydrateTheme(detail: TenantDetailData) {
    const t = detail.themeConfig;
    setThemePrimary(t.colorPrimary || '#18181B');
    setThemeAccent(t.colorAccent || '#0F766E');
    setThemeSurface(t.colorSurface || '#FFFFFF');
    setThemeFont(
      t.fontFamily === 'Inter' || t.fontFamily === 'Space Grotesk'
        ? t.fontFamily
        : 'Be Vietnam Pro',
    );
    setThemeHeroHeadline(t.heroHeadline ?? '');
    setThemeBannerUrl(t.bannerUrl ?? '');
    setThemeLogoUrl(t.logoUrl ?? '');
    setCustomCss(t.customCss ?? '');
    setCustomCssFilename(t.customCssFilename ?? '');
    setThemeReason('');
  }

  useEffect(() => {
    if (!tenant) {
      setDetailData(null);
      return;
    }

    let cancelled = false;
    setActiveTab('overview');
    setThemeMode('css_file');
    setLoading(true);
    setDetailData(null);
    setResetPassValue('');
    setResetPassReason('');
    setResetHandoff(null);
    setCopiedReset(false);

    async function load() {
      if (!tenant) return;
      try {
        if (isPreviewMode) {
          const fb = buildFallbackDetail(tenant);
          if (cancelled) return;
          setDetailData(fb);
          hydrateTheme(fb);
        } else {
          const live = await fetchTenantDetail(tenant.id);
          if (cancelled) return;
          setDetailData(live);
          hydrateTheme(live);
        }
      } catch {
        const fb = buildFallbackDetail(tenant);
        if (cancelled) return;
        setDetailData(fb);
        hydrateTheme(fb);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [tenant, isPreviewMode]);

  if (!tenant) return null;

  async function handleCssFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.css')) {
      onFeedback({ kind: 'err', text: 'Vui lòng chọn tệp có định dạng .css.' });
      return;
    }
    if (file.size > 32768) {
      onFeedback({
        kind: 'err',
        text: `File ${file.name} nặng ${(file.size / 1024).toFixed(1)} KB, vượt giới hạn tối đa 32 KB.`,
      });
      return;
    }

    try {
      const content = await file.text();
      setCustomCss(content);
      setCustomCssFilename(file.name);
      if (!themeReason.trim()) {
        setThemeReason(`Đẩy file CSS tùy chỉnh ${file.name} hỗ trợ cửa hàng`);
      }
      onFeedback({
        kind: 'ok',
        text: `Đã nạp file ${file.name} (${(file.size / 1024).toFixed(1)} KB). Bấm "Lưu & Đẩy giao diện" để áp dụng.`,
      });
    } catch {
      onFeedback({ kind: 'err', text: 'Không thể đọc nội dung tệp CSS vừa chọn.' });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  async function handleSaveTheme(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!detailData) return;

    const hexRegex = /^#[0-9A-Fa-f]{6}$/;
    if (!hexRegex.test(themePrimary) || !hexRegex.test(themeAccent) || !hexRegex.test(themeSurface)) {
      onFeedback({ kind: 'err', text: 'Mã màu phải đúng định dạng HEX 6 ký tự (ví dụ #18181B).' });
      return;
    }
    const cleanReason = themeReason.trim();
    if (cleanReason.length < 5) {
      onFeedback({
        kind: 'err',
        text: 'Vui lòng nhập lý do hỗ trợ chỉnh giao diện (tối thiểu 5 ký tự).',
      });
      return;
    }

    setThemeSubmitting(true);
    try {
      if (isPreviewMode) {
        setDetailData((prev) =>
          prev
            ? {
                ...prev,
                themeConfig: {
                  colorPrimary: themePrimary.toUpperCase(),
                  colorAccent: themeAccent.toUpperCase(),
                  colorSurface: themeSurface.toUpperCase(),
                  fontFamily: themeFont,
                  heroHeadline: themeHeroHeadline.trim(),
                  bannerUrl: themeBannerUrl.trim(),
                  logoUrl: themeLogoUrl.trim(),
                  customCss: customCss.trim(),
                  customCssFilename: customCss.trim() ? customCssFilename.trim() : '',
                },
              }
            : prev,
        );
        onFeedback({
          kind: 'ok',
          text: `Đã đẩy cấu hình giao diện / CSS cho ${detailData.name} (chế độ xem trước).`,
        });
      } else {
        await patchTenantThemeAdmin(detailData.id, {
          colorPrimary: themePrimary.toUpperCase(),
          colorAccent: themeAccent.toUpperCase(),
          colorSurface: themeSurface.toUpperCase(),
          fontFamily: themeFont,
          heroHeadline: themeHeroHeadline.trim(),
          bannerUrl: themeBannerUrl.trim(),
          logoUrl: themeLogoUrl.trim(),
          customCss: customCss.trim(),
          customCssFilename: customCss.trim() ? customCssFilename.trim() || 'custom-override.css' : '',
          reason: cleanReason,
        });
        const refreshed = await fetchTenantDetail(detailData.id);
        setDetailData(refreshed);
        hydrateTheme(refreshed);
        onFeedback({
          kind: 'ok',
          text: `Đã lưu & đẩy giao diện mới riêng cho cửa hàng ${detailData.name} (đã ghi audit_logs).`,
        });
      }
      setThemeReason('');
    } catch (err) {
      onFeedback({
        kind: 'err',
        text:
          err instanceof SuperAdminApiError
            ? err.message
            : 'Không thể lưu cấu hình giao diện cho cửa hàng.',
      });
    } finally {
      setThemeSubmitting(false);
    }
  }

  async function handleResetOwnerPassword(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!detailData) return;

    const cleanReason = resetPassReason.trim();
    if (resetPassValue.length < 8) {
      onFeedback({ kind: 'err', text: 'Mật khẩu tạm phải có tối thiểu 8 ký tự.' });
      return;
    }
    if (cleanReason.length < 5) {
      onFeedback({ kind: 'err', text: 'Vui lòng nhập lý do cấp lại mật khẩu (tối thiểu 5 ký tự).' });
      return;
    }

    setResetSubmitting(true);
    try {
      if (isPreviewMode) {
        setResetHandoff({
          slug: detailData.slug,
          email: detailData.owner?.email ?? `admin@${detailData.slug}.local`,
          password: resetPassValue,
        });
        onFeedback({
          kind: 'ok',
          text: `Đã cấp lại mật khẩu tạm cho chủ shop ${detailData.name} (chế độ xem trước).`,
        });
      } else {
        const res = await resetTenantOwnerPasswordAdmin(detailData.id, {
          newPassword: resetPassValue,
          reason: cleanReason,
        });
        setResetHandoff({
          slug: res.tenantSlug,
          email: res.ownerEmail,
          password: resetPassValue,
        });
        const refreshed = await fetchTenantDetail(detailData.id);
        setDetailData(refreshed);
        onFeedback({
          kind: 'ok',
          text: `Đã đặt lại mật khẩu tạm và thu hồi phiên đăng nhập cũ của chủ shop ${detailData.name}.`,
        });
      }
      setResetPassValue('');
      setResetPassReason('');
      setCopiedReset(false);
    } catch (err) {
      onFeedback({
        kind: 'err',
        text:
          err instanceof SuperAdminApiError
            ? err.message
            : 'Không thể cấp lại mật khẩu cho chủ cửa hàng.',
      });
    } finally {
      setResetSubmitting(false);
    }
  }

  async function copyResetHandoff() {
    if (!resetHandoff) return;
    const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
    const text = [
      `Thông tin đăng nhập mới (cấp lại bởi Super Admin):`,
      `- Link đăng nhập: ${origin}/login (ô cửa hàng nhập: ${resetHandoff.slug})`,
      `- Email: ${resetHandoff.email}`,
      `- Mật khẩu tạm: ${resetHandoff.password}`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedReset(true);
    } catch {
      setCopiedReset(false);
    }
  }

  const cssBytes = new TextEncoder().encode(customCss).length;
  const cssLineCount = customCss ? customCss.split('\n').length : 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="tenant-detail-title"
      className="fixed inset-0 z-50 flex justify-end bg-foreground/40"
    >
      <div className="flex h-full w-full max-w-xl flex-col border-l border-border bg-surface shadow-md">
        {/* Sticky Drawer Header */}
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 id="tenant-detail-title" className="truncate text-base font-semibold text-foreground">
                {detailData?.name ?? tenant.name}
              </h2>
              <span className="shrink-0 rounded-[4px] border border-border bg-surface-subtle px-2 py-0.5 text-[11px] font-semibold text-foreground">
                {detailData?.plan.code ?? tenant.planCode}
              </span>
            </div>
            <p className="mt-0.5 truncate font-mono text-xs text-muted-foreground">
              /s/{detailData?.slug ?? tenant.slug} · {detailData?.orderPrefix ?? tenant.orderPrefix}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng ngăn chi tiết"
            className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-[6px] text-muted-foreground hover:bg-surface-subtle"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Sticky 4-Tab Bar */}
        <div
          role="tablist"
          aria-label="Phân mục chi tiết cửa hàng"
          className="grid grid-cols-4 border-b border-border bg-surface-subtle px-3"
        >
          {(
            [
              { id: 'overview', label: 'Tổng quan', icon: LayoutGrid },
              { id: 'theme', label: 'Giao diện', icon: Palette },
              { id: 'account', label: 'Tài khoản', icon: KeyRound },
              { id: 'history', label: 'Lịch sử', icon: History },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(item.id)}
                className={`inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 border-b-2 px-2 text-xs font-medium transition-colors ${
                  active
                    ? 'border-primary text-primary'
                    : 'border-transparent text-muted-foreground hover:text-foreground'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {loading || !detailData ? (
            <div className="flex items-center justify-center gap-2 py-20 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Đang tải dữ liệu cửa hàng...
            </div>
          ) : activeTab === 'overview' ? (
            <div className="space-y-5">
              {/* Contract Summary */}
              <section className="rounded-[8px] border border-border bg-surface p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Hợp đồng thuê bao SaaS
                  </h3>
                  <span
                    className={`rounded-[4px] px-2 py-0.5 text-[11px] font-medium ${
                      detailData.subscription.renewalState === 'EXPIRED'
                        ? 'bg-danger/10 text-danger'
                        : detailData.subscription.renewalState === 'EXPIRING_SOON'
                          ? 'bg-warning/15 text-warning'
                          : 'bg-success/10 text-success'
                    }`}
                  >
                    {detailData.subscription.renewalState === 'EXPIRED'
                      ? 'Quá hạn thuê'
                      : detailData.subscription.renewalState === 'EXPIRING_SOON'
                        ? 'Sắp hết hạn'
                        : detailData.subscription.renewalState === 'FREE'
                          ? 'Gói miễn phí'
                          : 'Đang hiệu lực'}
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-[6px] bg-surface-subtle p-3">
                    <p className="text-muted-foreground">Phí thuê gói {detailData.plan.code}</p>
                    <p className="mt-1 text-sm font-semibold tabular-nums text-foreground">
                      {detailData.subscription.priceVndMonth.toLocaleString('vi-VN')} ₫/tháng
                    </p>
                  </div>
                  <div className="rounded-[6px] bg-surface-subtle p-3">
                    <p className="text-muted-foreground">Hạn hợp đồng</p>
                    <p className="mt-1 text-sm font-semibold tabular-nums text-foreground">
                      {detailData.subscription.periodEnd
                        ? new Date(detailData.subscription.periodEnd).toLocaleDateString('vi-VN')
                        : '—'}
                    </p>
                    {detailData.subscription.daysRemaining !== null ? (
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {detailData.subscription.daysRemaining > 0
                          ? `Còn ${detailData.subscription.daysRemaining} ngày`
                          : `Quá hạn ${Math.abs(detailData.subscription.daysRemaining)} ngày`}
                      </p>
                    ) : null}
                  </div>
                </div>
              </section>

              {/* Usage vs Plan Limits */}
              <section className="rounded-[8px] border border-border bg-surface-subtle p-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Mức sử dụng tài nguyên
                  </h3>
                  <span className="rounded-[4px] border border-border bg-surface px-2 py-0.5 text-[11px] font-medium text-foreground">
                    {detailData.status}
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
                  {[
                    { label: 'Sản phẩm', used: detailData.usage.productCount, max: detailData.plan.maxProducts },
                    { label: 'Nhân sự', used: detailData.usage.staffCount, max: detailData.plan.maxStaff },
                    { label: 'VTON tháng', used: detailData.usage.vtonUsed, max: detailData.plan.maxVtonMonthly },
                    { label: 'GPU (giây)', used: detailData.usage.gpuSecondsUsed, max: detailData.plan.maxGpuSeconds },
                  ].map((metric) => {
                    const pct =
                      metric.max > 0 ? Math.min(100, Math.round((metric.used / metric.max) * 100)) : 0;
                    return (
                      <div key={metric.label} className="rounded-[6px] border border-border bg-surface p-3">
                        <div className="flex items-center justify-between text-muted-foreground">
                          <span>{metric.label}</span>
                          <span className="font-semibold tabular-nums text-foreground">
                            {metric.used.toLocaleString('vi-VN')}/{metric.max.toLocaleString('vi-VN')}
                          </span>
                        </div>
                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-border">
                          <div
                            className={`h-full rounded-full ${
                              pct >= 100 ? 'bg-danger' : pct >= 80 ? 'bg-warning' : 'bg-accent'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
                <p className="mt-3 text-xs tabular-nums text-muted-foreground">
                  LLM Tokens: {detailData.usage.llmTokensUsed.toLocaleString('vi-VN')} /{' '}
                  {detailData.plan.maxLlmTokens.toLocaleString('vi-VN')}
                </p>
              </section>

              {/* VietQR Technical Status */}
              <section className="rounded-[8px] border border-border bg-surface p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Trạng thái VietQR
                  </h3>
                  <span
                    className={`rounded-[4px] px-2 py-0.5 text-xs font-medium ${
                      detailData.vietqrConfigured
                        ? 'bg-success/10 text-success'
                        : 'bg-warning/15 text-warning'
                    }`}
                  >
                    {detailData.vietqrConfigured ? 'Sẵn sàng' : 'Chưa cấu hình'}
                  </span>
                </div>
                <p className="mt-2 text-sm text-foreground">
                  {detailData.vietqrConfigured
                    ? `${detailData.bankCode ?? 'Ngân hàng'} · Tài khoản ${detailData.maskedBankAccount ?? '****'}`
                    : 'Chủ shop chưa cài đặt tài khoản ngân hàng nhận chuyển khoản.'}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Super Admin chỉ xem trạng thái kỹ thuật — không truy cập đơn hàng hay dữ liệu
                  khách mua riêng của cửa hàng.
                </p>
              </section>
            </div>
          ) : activeTab === 'theme' ? (
            <form onSubmit={handleSaveTheme} className="space-y-4">
              {/* Sub-mode switcher: Push .css file vs Quick color tokens */}
              <div className="grid grid-cols-2 gap-1.5 rounded-[6px] border border-border bg-surface-subtle p-1">
                <button
                  type="button"
                  onClick={() => setThemeMode('css_file')}
                  className={`inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-[4px] text-xs font-medium transition-colors ${
                    themeMode === 'css_file'
                      ? 'bg-surface text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <FileCode2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Đẩy file .css riêng
                </button>
                <button
                  type="button"
                  onClick={() => setThemeMode('quick_tokens')}
                  className={`inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-[4px] text-xs font-medium transition-colors ${
                    themeMode === 'quick_tokens'
                      ? 'bg-surface text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Palette className="h-3.5 w-3.5" aria-hidden="true" />
                  Chỉnh nhanh màu &amp; ảnh
                </button>
              </div>

              {themeMode === 'css_file' ? (
                <div className="space-y-3">
                  {/* Upload .css toolbar */}
                  <div className="rounded-[8px] border border-dashed border-border bg-surface-subtle p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-foreground">
                          Tải lên file CSS tùy chỉnh cho /s/{detailData.slug}
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          Sửa CSS trên máy rồi đẩy thẳng lên đây (tối đa 32 KB · lưu riêng trong{' '}
                          <span className="font-mono">theme_config.custom_css</span>).
                        </p>
                      </div>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".css,text/css"
                        onChange={(e) => void handleCssFileChange(e)}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-[6px] bg-primary px-3.5 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-92"
                      >
                        <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                        Chọn file .css
                      </button>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border pt-3">
                      <button
                        type="button"
                        onClick={() =>
                          downloadTextFile(
                            `${detailData.slug}-starter.css`,
                            buildStarterCss(detailData),
                          )
                        }
                        className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-[6px] border border-border bg-surface px-3 text-[11px] font-medium text-foreground hover:bg-surface-subtle"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        Tải file mẫu .css
                      </button>
                      {customCss.trim() ? (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              downloadTextFile(
                                customCssFilename || `${detailData.slug}-custom.css`,
                                customCss,
                              )
                            }
                            className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-[6px] border border-border bg-surface px-3 text-[11px] font-medium text-foreground hover:bg-surface-subtle"
                          >
                            <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Tải CSS hiện tại
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setCustomCss('');
                              setCustomCssFilename('');
                            }}
                            className="inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-[6px] border border-danger/30 bg-surface px-2.5 text-[11px] font-medium text-danger hover:bg-danger/10"
                          >
                            <Trash2 className="h-3 w-3" aria-hidden="true" />
                            Xóa CSS
                          </button>
                        </>
                      ) : null}
                    </div>
                  </div>

                  {/* Monospace CSS Code Editor */}
                  <div>
                    <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                      <label htmlFor="tenantCustomCss" className="font-medium text-foreground">
                        Nội dung CSS {customCssFilename ? `(${customCssFilename})` : ''}
                      </label>
                      <span className="font-mono tabular-nums">
                        {cssLineCount} dòng · {(cssBytes / 1024).toFixed(1)} / 32.0 KB
                      </span>
                    </div>
                    <textarea
                      id="tenantCustomCss"
                      rows={10}
                      spellCheck={false}
                      value={customCss}
                      onChange={(e) => setCustomCss(e.target.value)}
                      placeholder={`:root {\n  --color-primary: #1B365D;\n  --color-accent: #0F766E;\n}\n/* Dán hoặc tải file .css tùy chỉnh vào đây */`}
                      className="mt-1.5 w-full rounded-[6px] border border-border bg-surface-subtle p-3 font-mono text-xs leading-relaxed text-foreground focus:border-primary focus:bg-surface focus:outline-none"
                    />
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      Bộ lọc bảo mật tự động chặn <span className="font-mono">@import</span>,{' '}
                      <span className="font-mono">&lt;script&gt;</span>,{' '}
                      <span className="font-mono">&lt;/style&gt;</span> và{' '}
                      <span className="font-mono">javascript:</span>.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {/* Live Mini Preview + WCAG Guard */}
                  {(() => {
                    const ratioSurface = computeContrastRatio(themePrimary, themeSurface);
                    const isDarkSurface = relativeLuminance(themeSurface) < 0.2;
                    const previewText = isDarkSurface ? '#F8FAFC' : '#18181B';
                    const wcagPass = ratioSurface >= 4.5;
                    return (
                      <div className="space-y-2">
                        <div
                          className="flex items-center justify-between rounded-[6px] border border-border px-3.5 py-2.5"
                          style={{ backgroundColor: themeSurface, color: previewText }}
                        >
                          <div>
                            <p className="text-xs font-semibold tracking-wide uppercase">
                              {detailData.name}
                            </p>
                            <p className="text-[11px] opacity-75">
                              {themeHeroHeadline.trim() || 'Xem trước màu thương hiệu'}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span
                              className="rounded-[4px] px-2 py-0.5 text-[10px] font-semibold text-white"
                              style={{ backgroundColor: themeAccent }}
                            >
                              AR / AI
                            </span>
                            <span
                              className="rounded-[4px] px-2.5 py-1 text-[11px] font-medium text-white"
                              style={{ backgroundColor: themePrimary }}
                            >
                              Mua ngay
                            </span>
                          </div>
                        </div>
                        <div
                          className={`flex items-center justify-between rounded-[4px] px-2.5 py-1.5 text-[11px] ${
                            wcagPass ? 'bg-success/10 text-success' : 'bg-warning/15 text-warning'
                          }`}
                        >
                          <span>
                            Tương phản WCAG: <strong className="tabular-nums">{ratioSurface}:1</strong>
                          </span>
                          <span className="font-medium">
                            {wcagPass ? 'Đạt chuẩn (>= 4.5:1)' : 'Cảnh báo: tương phản thấp'}
                          </span>
                        </div>
                      </div>
                    );
                  })()}

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setThemePrimary('#18181B');
                        setThemeAccent('#0F766E');
                        setThemeSurface('#FFFFFF');
                        setThemeFont('Be Vietnam Pro');
                      }}
                      className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-foreground"
                    >
                      <RotateCcw className="h-3 w-3" aria-hidden="true" />
                      Khôi phục mặc định trung tính
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2.5">
                    {[
                      { id: 'themePrimary', label: 'Màu chủ đạo', val: themePrimary, set: setThemePrimary },
                      { id: 'themeAccent', label: 'Màu nhấn AI', val: themeAccent, set: setThemeAccent },
                      { id: 'themeSurface', label: 'Màu nền', val: themeSurface, set: setThemeSurface },
                    ].map((field) => (
                      <div key={field.id}>
                        <label htmlFor={field.id} className="block text-[11px] font-medium text-foreground">
                          {field.label}
                        </label>
                        <div className="mt-1 flex items-center gap-1.5 rounded-[6px] border border-border bg-surface px-2 py-1">
                          <input
                            type="color"
                            aria-label={field.label}
                            value={/^#[0-9A-Fa-f]{6}$/.test(field.val) ? field.val : '#18181B'}
                            onChange={(e) => field.set(e.target.value.toUpperCase())}
                            className="h-6 w-6 shrink-0 cursor-pointer border-0 bg-transparent p-0"
                          />
                          <input
                            id={field.id}
                            type="text"
                            value={field.val}
                            onChange={(e) => field.set(e.target.value.toUpperCase())}
                            className="w-full min-w-0 bg-transparent font-mono text-[11px] text-foreground focus:outline-none"
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label htmlFor="themeFontSelect" className="block text-[11px] font-medium text-foreground">
                        Phông chữ
                      </label>
                      <select
                        id="themeFontSelect"
                        value={themeFont}
                        onChange={(e) =>
                          setThemeFont(e.target.value as 'Be Vietnam Pro' | 'Inter' | 'Space Grotesk')
                        }
                        className="mt-1 min-h-10 w-full rounded-[6px] border border-border bg-surface px-2.5 text-xs text-foreground"
                      >
                        <option value="Be Vietnam Pro">Be Vietnam Pro</option>
                        <option value="Inter">Inter</option>
                        <option value="Space Grotesk">Space Grotesk</option>
                      </select>
                    </div>
                    <div>
                      <span className="block text-[11px] font-medium text-foreground">Nền nhanh</span>
                      <div className="mt-1 grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => setThemeSurface('#FFFFFF')}
                          className={`min-h-10 cursor-pointer rounded-[6px] border text-xs font-medium ${
                            themeSurface === '#FFFFFF'
                              ? 'border-primary bg-surface-subtle text-primary'
                              : 'border-border bg-surface text-muted-foreground'
                          }`}
                        >
                          Sáng
                        </button>
                        <button
                          type="button"
                          onClick={() => setThemeSurface('#111827')}
                          className={`min-h-10 cursor-pointer rounded-[6px] border text-xs font-medium ${
                            themeSurface === '#111827'
                              ? 'border-primary bg-surface-subtle text-primary'
                              : 'border-border bg-surface text-muted-foreground'
                          }`}
                        >
                          Tối
                        </button>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="themeHeroHeadline" className="block text-[11px] font-medium text-foreground">
                      Tiêu đề Hero (tùy chọn)
                    </label>
                    <input
                      id="themeHeroHeadline"
                      type="text"
                      maxLength={140}
                      value={themeHeroHeadline}
                      onChange={(e) => setThemeHeroHeadline(e.target.value)}
                      placeholder="Bộ sưu tập Thu Đông tối giản"
                      className="mt-1 min-h-10 w-full rounded-[6px] border border-border bg-surface px-3 text-xs text-foreground"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label htmlFor="themeLogoUrl" className="block text-[11px] font-medium text-foreground">
                        Logo URL
                      </label>
                      <input
                        id="themeLogoUrl"
                        type="text"
                        maxLength={500}
                        value={themeLogoUrl}
                        onChange={(e) => setThemeLogoUrl(e.target.value)}
                        placeholder="https://.../logo.png"
                        className="mt-1 min-h-10 w-full rounded-[6px] border border-border bg-surface px-3 font-mono text-[11px]"
                      />
                    </div>
                    <div>
                      <label htmlFor="themeBannerUrl" className="block text-[11px] font-medium text-foreground">
                        Banner URL
                      </label>
                      <input
                        id="themeBannerUrl"
                        type="text"
                        maxLength={500}
                        value={themeBannerUrl}
                        onChange={(e) => setThemeBannerUrl(e.target.value)}
                        placeholder="/images/storefront/hero-editorial.jpg"
                        className="mt-1 min-h-10 w-full rounded-[6px] border border-border bg-surface px-3 font-mono text-[11px]"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Shared Audit Reason + Save CTA */}
              <div className="space-y-3 border-t border-border pt-4">
                <div>
                  <label htmlFor="themeSupportReason" className="block text-xs font-medium text-foreground">
                    Lý do hỗ trợ cập nhật giao diện (lưu audit_logs)
                  </label>
                  <input
                    id="themeSupportReason"
                    type="text"
                    required
                    minLength={5}
                    value={themeReason}
                    onChange={(e) => setThemeReason(e.target.value)}
                    placeholder="Ví dụ: Đẩy file custom.css chỉnh giao diện theo yêu cầu chủ shop"
                    className="mt-1 min-h-10 w-full rounded-[6px] border border-border bg-surface px-3 text-xs text-foreground focus:border-primary focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={themeSubmitting}
                  className="min-h-11 w-full cursor-pointer rounded-[6px] bg-primary px-4 text-xs font-medium text-primary-foreground disabled:opacity-60"
                >
                  {themeSubmitting ? 'Đang lưu & đẩy giao diện...' : 'Lưu & Đẩy giao diện cho cửa hàng'}
                </button>
              </div>
            </form>
          ) : activeTab === 'account' ? (
            <div className="space-y-4">
              <section className="rounded-[8px] border border-border bg-surface-subtle p-4 text-xs">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Chủ cửa hàng (TENANT_ADMIN)
                </p>
                {detailData.owner ? (
                  <div className="mt-2 space-y-1">
                    <p className="text-sm font-semibold text-foreground">{detailData.owner.fullName}</p>
                    <p className="font-mono text-muted-foreground">{detailData.owner.email}</p>
                    {detailData.owner.phone ? (
                      <p className="text-muted-foreground">SĐT: {detailData.owner.phone}</p>
                    ) : null}
                  </div>
                ) : (
                  <p className="mt-2 text-muted-foreground">
                    Chưa tìm thấy tài khoản TENANT_ADMIN đang hoạt động.
                  </p>
                )}
              </section>

              {resetHandoff ? (
                <div className="space-y-2.5 rounded-[8px] border border-success/40 bg-success/5 p-4 text-xs">
                  <p className="font-medium text-success">
                    Đã cấp lại mật khẩu tạm và thu hồi toàn bộ phiên đăng nhập cũ:
                  </p>
                  <div className="space-y-1 font-mono text-foreground">
                    <p>Đăng nhập: /login (slug: {resetHandoff.slug})</p>
                    <p>Email: {resetHandoff.email}</p>
                    <p>Mật khẩu tạm: {resetHandoff.password}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void copyResetHandoff()}
                    className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-[6px] bg-primary px-3 text-xs font-medium text-primary-foreground"
                  >
                    {copiedReset ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedReset ? 'Đã sao chép thông tin đăng nhập' : 'Sao chép gửi chủ shop'}
                  </button>
                </div>
              ) : null}

              {detailData.owner ? (
                <form
                  onSubmit={handleResetOwnerPassword}
                  className="space-y-3 rounded-[8px] border border-border bg-surface p-4"
                >
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Cấp lại mật khẩu tạm
                  </h3>
                  <div>
                    <label htmlFor="resetOwnerPass" className="block text-xs font-medium text-foreground">
                      Mật khẩu tạm mới (&gt;= 8 ký tự, gồm chữ và số)
                    </label>
                    <input
                      id="resetOwnerPass"
                      type="text"
                      required
                      minLength={8}
                      value={resetPassValue}
                      onChange={(e) => setResetPassValue(e.target.value)}
                      placeholder="ResetPass2026"
                      className="mt-1 min-h-10 w-full rounded-[6px] border border-border bg-surface px-3 font-mono text-sm text-foreground focus:border-primary focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="resetOwnerReason" className="block text-xs font-medium text-foreground">
                      Lý do cấp lại mật khẩu (lưu audit_logs)
                    </label>
                    <input
                      id="resetOwnerReason"
                      type="text"
                      required
                      minLength={5}
                      value={resetPassReason}
                      onChange={(e) => setResetPassReason(e.target.value)}
                      placeholder="Chủ shop quên mật khẩu, đã xác minh qua SĐT"
                      className="mt-1 min-h-10 w-full rounded-[6px] border border-border bg-surface px-3 text-sm text-foreground focus:border-primary focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={resetSubmitting}
                    className="min-h-11 w-full cursor-pointer rounded-[6px] bg-primary px-4 text-xs font-medium text-primary-foreground disabled:opacity-60"
                  >
                    {resetSubmitting
                      ? 'Đang đặt lại mật khẩu...'
                      : 'Đặt lại mật khẩu & Thu hồi phiên cũ'}
                  </button>
                </form>
              ) : null}
            </div>
          ) : (
            <section className="rounded-[8px] border border-border bg-surface p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Lịch sử thao tác gần nhất ({detailData.recentAuditLogs.length})
              </h3>
              {detailData.recentAuditLogs.length === 0 ? (
                <p className="mt-3 text-xs text-muted-foreground">
                  Chưa có bản ghi kiểm toán nào cho cửa hàng này.
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-border text-xs">
                  {detailData.recentAuditLogs.map((log) => (
                    <li key={log.id} className="py-3 first:pt-0 last:pb-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-medium text-foreground">{log.action}</span>
                        <span className="tabular-nums text-muted-foreground">
                          {new Date(log.createdAt).toLocaleString('vi-VN', {
                            hour: '2-digit',
                            minute: '2-digit',
                            day: '2-digit',
                            month: '2-digit',
                          })}
                        </span>
                      </div>
                      <p className="mt-1 text-muted-foreground">
                        {log.actorRole}
                        {log.reason ? ` · ${log.reason}` : ''}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
