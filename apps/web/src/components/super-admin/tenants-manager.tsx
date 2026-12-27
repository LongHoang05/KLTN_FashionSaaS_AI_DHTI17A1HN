'use client';

import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CalendarPlus,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  KeyRound,
  Loader2,
  Palette,
  Plus,
  RotateCcw,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  FALLBACK_AUDIT_LOGS,
  FALLBACK_TENANTS,
  SuperAdminApiError,
  createTenantDirect,
  fetchSuperAdminTenants,
  fetchTenantDetail,
  patchTenantPlan,
  patchTenantStatus,
  patchTenantThemeAdmin,
  renewTenantSubscriptionAdmin,
  resetTenantOwnerPasswordAdmin,
  type SuperAdminTenantItem,
  type TenantDetailData,
} from './super-admin-api';
import { SuperAdminShell } from './super-admin-shell';

type StatusFilter = 'ALL' | 'PROVISIONING' | 'ACTIVE' | 'SUSPENDED';

interface StatusActionTarget {
  tenant: SuperAdminTenantItem;
  nextStatus: 'ACTIVE' | 'SUSPENDED';
  title: string;
  confirmLabel: string;
  defaultReason: string;
}

interface ProvisionedHandoff {
  shopName: string;
  slug: string;
  email: string;
  password: string;
  planCode: string;
}

function slugify(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 63);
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

export function SuperAdminTenantsManager() {
  const [tenants, setTenants] = useState<SuperAdminTenantItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [isPreviewMode, setIsPreviewMode] = useState(false);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');

  const [statusAction, setStatusAction] = useState<StatusActionTarget | null>(null);
  const [statusReason, setStatusReason] = useState('');

  const [planModalTenant, setPlanModalTenant] = useState<SuperAdminTenantItem | null>(null);
  const [nextPlanCode, setNextPlanCode] = useState<'FREE' | 'PRO'>('PRO');
  const [planReason, setPlanReason] = useState('');
  const [resetUsage, setResetUsage] = useState(false);

  const [renewTenant, setRenewTenant] = useState<SuperAdminTenantItem | null>(null);
  const [renewMonths, setRenewMonths] = useState<1 | 3 | 6 | 12>(1);
  const [renewResetUsage, setRenewResetUsage] = useState(true);
  const [renewReason, setRenewReason] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [newShopName, setNewShopName] = useState('');
  const [newSlug, setNewSlug] = useState('');
  const [newSlugTouched, setNewSlugTouched] = useState(false);
  const [newFullName, setNewFullName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newPlanCode, setNewPlanCode] = useState<'FREE' | 'PRO'>('PRO');
  const [handoff, setHandoff] = useState<ProvisionedHandoff | null>(null);
  const [copiedHandoff, setCopiedHandoff] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailData, setDetailData] = useState<TenantDetailData | null>(null);
  const [resetPassValue, setResetPassValue] = useState('');
  const [resetPassReason, setResetPassReason] = useState('');
  const [resetSubmitting, setResetSubmitting] = useState(false);
  const [resetHandoff, setResetHandoff] = useState<{
    slug: string;
    email: string;
    password: string;
  } | null>(null);
  const [copiedReset, setCopiedReset] = useState(false);

  const [themePrimary, setThemePrimary] = useState('#18181B');
  const [themeAccent, setThemeAccent] = useState('#0F766E');
  const [themeSurface, setThemeSurface] = useState('#FFFFFF');
  const [themeFont, setThemeFont] = useState<'Be Vietnam Pro' | 'Inter' | 'Space Grotesk'>(
    'Be Vietnam Pro',
  );
  const [themeHeroHeadline, setThemeHeroHeadline] = useState('');
  const [themeBannerUrl, setThemeBannerUrl] = useState('');
  const [themeLogoUrl, setThemeLogoUrl] = useState('');
  const [themeReason, setThemeReason] = useState('');
  const [themeSubmitting, setThemeSubmitting] = useState(false);

  async function loadTenants() {
    setLoading(true);
    try {
      const live = await fetchSuperAdminTenants();
      setTenants(live);
      setIsPreviewMode(false);
    } catch {
      setTenants(FALLBACK_TENANTS);
      setIsPreviewMode(true);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadTenants();
  }, []);

  const pendingCount = tenants.filter((t) => t.status === 'PROVISIONING').length;

  const filtered = tenants.filter((t) => {
    if (statusFilter !== 'ALL' && t.status !== statusFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      t.name.toLowerCase().includes(q) ||
      t.slug.toLowerCase().includes(q) ||
      (t.contactEmail ?? '').toLowerCase().includes(q)
    );
  });

  function openStatusModal(tenant: SuperAdminTenantItem, nextStatus: 'ACTIVE' | 'SUSPENDED') {
    const isApprove = tenant.status === 'PROVISIONING' && nextStatus === 'ACTIVE';
    const isReject = tenant.status === 'PROVISIONING' && nextStatus === 'SUSPENDED';
    const title = isApprove
      ? `Duyệt & kích hoạt cửa hàng ${tenant.name}`
      : isReject
        ? `Từ chối hồ sơ cửa hàng ${tenant.name}`
        : nextStatus === 'ACTIVE'
          ? `Mở khóa cửa hàng ${tenant.name}`
          : `Tạm khóa cửa hàng ${tenant.name}`;

    const confirmLabel = isApprove
      ? 'Duyệt & Kích hoạt'
      : isReject
        ? 'Xác nhận từ chối'
        : nextStatus === 'ACTIVE'
          ? 'Mở khóa'
          : 'Tạm khóa';

    const defaultReason = isApprove
      ? 'Đã xác minh thông tin chủ cửa hàng và kích hoạt mở bán'
      : '';

    setStatusAction({ tenant, nextStatus, title, confirmLabel, defaultReason });
    setStatusReason(defaultReason);
  }

  async function handleConfirmStatus(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!statusAction) return;
    const cleanReason = statusReason.trim();
    if (cleanReason.length < 5) {
      setFeedback({ kind: 'err', text: 'Vui lòng nhập lý do tối thiểu 5 ký tự.' });
      return;
    }

    setSubmitting(true);
    setFeedback(null);

    try {
      if (isPreviewMode) {
        setTenants((prev) =>
          prev.map((item) =>
            item.id === statusAction.tenant.id
              ? {
                  ...item,
                  status: statusAction.nextStatus,
                  suspendedReason: statusAction.nextStatus === 'SUSPENDED' ? cleanReason : null,
                }
              : item,
          ),
        );
        setFeedback({
          kind: 'ok',
          text: `Đã cập nhật trạng thái ${statusAction.tenant.name} sang ${statusAction.nextStatus} (chế độ xem trước).`,
        });
      } else {
        await patchTenantStatus(statusAction.tenant.id, {
          status: statusAction.nextStatus,
          reason: cleanReason,
        });
        await loadTenants();
        setFeedback({
          kind: 'ok',
          text:
            statusAction.tenant.status === 'PROVISIONING' && statusAction.nextStatus === 'ACTIVE'
              ? `Đã duyệt và kích hoạt cửa hàng ${statusAction.tenant.name}. Chủ shop đã có thể đăng nhập!`
              : `Đã cập nhật trạng thái cửa hàng ${statusAction.tenant.name} và ghi nhật ký kiểm toán.`,
        });
      }
      setStatusAction(null);
      setStatusReason('');
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof SuperAdminApiError ? err.message : 'Không thể cập nhật trạng thái cửa hàng.',
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmPlan(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!planModalTenant) return;
    const cleanReason = planReason.trim();
    if (cleanReason.length < 3) {
      setFeedback({ kind: 'err', text: 'Vui lòng nhập lý do thay đổi gói thuê bao.' });
      return;
    }

    setSubmitting(true);
    setFeedback(null);

    try {
      if (isPreviewMode) {
        const maxVton = nextPlanCode === 'PRO' ? 200 : 20;
        const maxGpu = nextPlanCode === 'PRO' ? 12000 : 1200;
        const maxLlm = nextPlanCode === 'PRO' ? 2000000 : 100000;
        setTenants((prev) =>
          prev.map((item) => {
            if (item.id !== planModalTenant.id) return item;
            const vtonUsed = resetUsage ? 0 : item.usage.vtonUsed;
            const gpuSecondsUsed = resetUsage ? 0 : item.usage.gpuSecondsUsed;
            const llmTokensUsed = resetUsage ? 0 : item.usage.llmTokensUsed;
            const vtonPct = Math.min(100, Math.round((vtonUsed / maxVton) * 100));
            const llmPct = Math.min(100, Math.round((llmTokensUsed / maxLlm) * 100));
            return {
              ...item,
              planCode: nextPlanCode,
              planName: nextPlanCode === 'PRO' ? 'Gói Chuyên nghiệp (PRO)' : 'Gói Miễn phí',
              usage: {
                vtonUsed,
                maxVtonMonthly: maxVton,
                gpuSecondsUsed,
                maxGpuSeconds: maxGpu,
                llmTokensUsed,
                maxLlmTokens: maxLlm,
                vtonPct,
                llmPct,
                alertLevel:
                  Math.max(vtonPct, llmPct) >= 100
                    ? 'EXHAUSTED_100'
                    : Math.max(vtonPct, llmPct) >= 80
                      ? 'WARNING_80'
                      : 'OK',
              },
            };
          }),
        );
        setFeedback({
          kind: 'ok',
          text: `Đã đổi gói của ${planModalTenant.name} sang ${nextPlanCode} (chế độ xem trước).`,
        });
      } else {
        await patchTenantPlan(planModalTenant.id, {
          planCode: nextPlanCode,
          reason: cleanReason,
          resetUsage,
        });
        await loadTenants();
        setFeedback({
          kind: 'ok',
          text: `Đã đổi gói cửa hàng ${planModalTenant.name} sang ${nextPlanCode} thành công.`,
        });
      }
      setPlanModalTenant(null);
      setPlanReason('');
      setResetUsage(false);
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof SuperAdminApiError ? err.message : 'Không thể cập nhật gói thuê bao.',
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmRenew(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!renewTenant) return;
    const cleanReason = renewReason.trim();
    if (cleanReason.length < 5) {
      setFeedback({ kind: 'err', text: 'Vui lòng nhập ghi chú gia hạn tối thiểu 5 ký tự.' });
      return;
    }

    setSubmitting(true);
    setFeedback(null);

    try {
      if (isPreviewMode) {
        const currentEnd = renewTenant.subscription.periodEnd
          ? new Date(renewTenant.subscription.periodEnd)
          : new Date();
        const base = currentEnd.getTime() > Date.now() ? currentEnd : new Date();
        const nextEnd = new Date(base.getTime() + renewMonths * 30 * 24 * 60 * 60 * 1000);
        const daysRemaining = Math.ceil((nextEnd.getTime() - Date.now()) / (24 * 60 * 60 * 1000));
        setTenants((prev) =>
          prev.map((item) =>
            item.id === renewTenant.id
              ? {
                  ...item,
                  subscription: {
                    ...item.subscription,
                    status: item.planCode === 'PRO' ? 'SUB_ACTIVE' : item.subscription.status,
                    periodEnd: nextEnd.toISOString(),
                    daysRemaining,
                    renewalState: item.subscription.priceVndMonth > 0 ? 'ACTIVE' : 'FREE',
                  },
                  usage: renewResetUsage
                    ? {
                        ...item.usage,
                        vtonUsed: 0,
                        gpuSecondsUsed: 0,
                        llmTokensUsed: 0,
                        vtonPct: 0,
                        llmPct: 0,
                        alertLevel: 'OK',
                      }
                    : item.usage,
                }
              : item,
          ),
        );
        setFeedback({
          kind: 'ok',
          text: `Đã gia hạn +${renewMonths} tháng cho ${renewTenant.name} (chế độ xem trước).`,
        });
      } else {
        const res = await renewTenantSubscriptionAdmin(renewTenant.id, {
          months: renewMonths,
          resetUsage: renewResetUsage,
          reason: cleanReason,
        });
        await loadTenants();
        setFeedback({
          kind: 'ok',
          text: `Đã gia hạn +${res.months} tháng gói ${res.planCode} cho ${renewTenant.name} (tổng ${res.amountVnd.toLocaleString('vi-VN')} ₫ · đến ${new Date(res.periodEnd).toLocaleDateString('vi-VN')}).`,
        });
      }
      setRenewTenant(null);
      setRenewReason('');
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof SuperAdminApiError ? err.message : 'Không thể gia hạn hợp đồng thuê bao.',
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateDirect(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);

    try {
      const res = await createTenantDirect({
        shopName: newShopName.trim(),
        slug: newSlug.trim().toLowerCase(),
        fullName: newFullName.trim(),
        phone: newPhone.trim(),
        email: newEmail.trim(),
        password: newPassword,
        planCode: newPlanCode,
      });

      setHandoff({
        shopName: res.tenant.name,
        slug: res.tenant.slug,
        email: res.owner.email,
        password: newPassword,
        planCode: res.tenant.planCode,
      });
      setCopiedHandoff(false);
      await loadTenants();
      setFeedback({
        kind: 'ok',
        text: `Đã khởi tạo trực tiếp cửa hàng ${res.tenant.name} (ACTIVE · gói ${res.tenant.planCode}).`,
      });
    } catch (err) {
      setFeedback({
        kind: 'err',
        text:
          err instanceof SuperAdminApiError
            ? err.message
            : 'Không thể tạo cửa hàng trực tiếp (cần đăng nhập quyền Super Admin).',
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function copyHandoffInfo() {
    if (!handoff) return;
    const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
    const text = [
      `Thông tin cửa hàng ${handoff.shopName} (Gói ${handoff.planCode})`,
      `- Link Storefront: ${origin}/s/${handoff.slug}`,
      `- Link Đăng nhập quản trị: ${origin}/login (ô cửa hàng nhập: ${handoff.slug})`,
      `- Email: ${handoff.email}`,
      `- Mật khẩu: ${handoff.password}`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedHandoff(true);
    } catch {
      setCopiedHandoff(false);
    }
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

  function hydrateThemeEditor(detail: TenantDetailData) {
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
    setThemeReason('');
  }

  async function openTenantDetail(tenant: SuperAdminTenantItem) {
    setDetailOpen(true);
    setDetailLoading(true);
    setDetailData(null);
    setResetPassValue('');
    setResetPassReason('');
    setResetHandoff(null);
    setCopiedReset(false);

    try {
      if (isPreviewMode) {
        const fallback = buildFallbackDetail(tenant);
        setDetailData(fallback);
        hydrateThemeEditor(fallback);
      } else {
        const res = await fetchTenantDetail(tenant.id);
        setDetailData(res);
        hydrateThemeEditor(res);
      }
    } catch {
      const fallback = buildFallbackDetail(tenant);
      setDetailData(fallback);
      hydrateThemeEditor(fallback);
    } finally {
      setDetailLoading(false);
    }
  }

  async function handleSaveTenantTheme(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!detailData) return;

    const hexRegex = /^#[0-9A-Fa-f]{6}$/;
    if (!hexRegex.test(themePrimary) || !hexRegex.test(themeAccent) || !hexRegex.test(themeSurface)) {
      setFeedback({ kind: 'err', text: 'Mã màu phải đúng định dạng HEX 6 ký tự (ví dụ #18181B).' });
      return;
    }
    const cleanReason = themeReason.trim();
    if (cleanReason.length < 5) {
      setFeedback({ kind: 'err', text: 'Vui lòng nhập lý do hỗ trợ chỉnh giao diện (tối thiểu 5 ký tự).' });
      return;
    }

    setThemeSubmitting(true);
    setFeedback(null);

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
                },
              }
            : prev,
        );
        setFeedback({
          kind: 'ok',
          text: `Đã cập nhật giao diện theme_config cho ${detailData.name} (chế độ xem trước).`,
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
          reason: cleanReason,
        });
        const refreshed = await fetchTenantDetail(detailData.id);
        setDetailData(refreshed);
        hydrateThemeEditor(refreshed);
        setFeedback({
          kind: 'ok',
          text: `Đã lưu cấu hình giao diện mới riêng cho cửa hàng ${detailData.name} và ghi nhận vào audit_logs.`,
        });
      }
      setThemeReason('');
    } catch (err) {
      setFeedback({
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
      setFeedback({ kind: 'err', text: 'Mật khẩu tạm phải có tối thiểu 8 ký tự.' });
      return;
    }
    if (cleanReason.length < 5) {
      setFeedback({ kind: 'err', text: 'Vui lòng nhập lý do cấp lại mật khẩu (tối thiểu 5 ký tự).' });
      return;
    }

    setResetSubmitting(true);
    setFeedback(null);

    try {
      if (isPreviewMode) {
        setResetHandoff({
          slug: detailData.slug,
          email: detailData.owner?.email ?? `admin@${detailData.slug}.local`,
          password: resetPassValue,
        });
        setFeedback({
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
        setFeedback({
          kind: 'ok',
          text: `Đã đặt lại mật khẩu tạm và thu hồi phiên đăng nhập cũ của chủ shop ${detailData.name}.`,
        });
      }
      setResetPassValue('');
      setResetPassReason('');
      setCopiedReset(false);
    } catch (err) {
      setFeedback({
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

  return (
    <SuperAdminShell
      title="Quản lý cửa hàng (Tenants)"
      subtitle="Xét duyệt hồ sơ mở cửa hàng mới, khởi tạo trực tiếp tài khoản cho khách thuê và kiểm soát hạn mức GPU/AI."
      action={
        <button
          type="button"
          onClick={() => {
            setCreateOpen(true);
            setHandoff(null);
            setNewShopName('');
            setNewSlug('');
            setNewSlugTouched(false);
            setNewFullName('');
            setNewPhone('');
            setNewEmail('');
            setNewPassword('');
            setNewPlanCode('PRO');
          }}
          className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-[6px] bg-primary px-4 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-92"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Tạo cửa hàng &amp; cấp tài khoản
        </button>
      }
    >
      {isPreviewMode ? (
        <div
          role="status"
          className="mb-5 flex items-start gap-2.5 rounded-[8px] border border-warning/40 bg-warning/10 px-4 py-3 text-xs text-warning"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Đang ở chế độ xem trước cục bộ (chưa đăng nhập quyền Super Admin hoặc chưa kết nối CSDL).
            Hãy đăng nhập <span className="font-mono font-medium">superadmin@platform.local</span>{' '}
            tại <span className="font-mono">/login</span> để duyệt &amp; tạo shop thật trên Supabase.
          </span>
        </div>
      ) : null}

      {feedback ? (
        <div
          role="alert"
          className={`mb-5 flex items-center gap-2 rounded-[8px] border px-4 py-3 text-sm ${
            feedback.kind === 'ok'
              ? 'border-success/40 bg-success/10 text-success'
              : 'border-danger/40 bg-danger/10 text-danger'
          }`}
        >
          {feedback.kind === 'ok' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>{feedback.text}</span>
        </div>
      ) : null}

      {/* Filter Bar */}
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo tên cửa hàng, slug hoặc email..."
            aria-label="Tìm kiếm cửa hàng"
            className="min-h-11 w-full rounded-[6px] border border-border bg-surface pl-10 pr-3.5 text-sm text-foreground focus:border-primary focus:outline-none"
          />
        </div>

        <div
          className="flex flex-wrap items-center gap-1.5"
          role="tablist"
          aria-label="Lọc theo trạng thái"
        >
          {(
            [
              { key: 'ALL', label: 'Tất cả' },
              {
                key: 'PROVISIONING',
                label: pendingCount > 0 ? `Chờ duyệt (${pendingCount})` : 'Chờ duyệt',
              },
              { key: 'ACTIVE', label: 'Đang hoạt động' },
              { key: 'SUSPENDED', label: 'Tạm khóa' },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={statusFilter === item.key}
              onClick={() => setStatusFilter(item.key)}
              className={`min-h-11 cursor-pointer rounded-[6px] border px-3.5 text-xs font-medium transition-colors ${
                statusFilter === item.key
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-surface text-foreground hover:bg-surface-subtle'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tenants Table */}
      <div className="overflow-x-auto rounded-[8px] border border-border bg-surface">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Đang tải danh sách cửa hàng...
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center text-sm text-muted-foreground">
            Không tìm thấy cửa hàng nào phù hợp bộ lọc hiện tại.
          </div>
        ) : (
          <table className="w-full min-w-[880px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border bg-surface-subtle text-xs font-medium text-muted-foreground">
                <th className="px-4 py-3">Cửa hàng</th>
                <th className="px-4 py-3">Trạng thái</th>
                <th className="px-4 py-3">Gói &amp; Hạn thuê</th>
                <th className="px-4 py-3">Hạn mức VTON</th>
                <th className="px-4 py-3">GPU / LLM</th>
                <th className="px-4 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.map((tenant) => (
                <tr key={tenant.id} className="hover:bg-surface-subtle/60">
                  <td className="px-4 py-4">
                    <button
                      type="button"
                      onClick={() => void openTenantDetail(tenant)}
                      className="cursor-pointer text-left font-semibold text-foreground underline-offset-4 hover:underline"
                    >
                      {tenant.name}
                    </button>
                    <p className="mt-0.5 font-mono text-xs text-muted-foreground">
                      /s/{tenant.slug} · {tenant.orderPrefix}
                      {tenant.contactEmail ? ` · ${tenant.contactEmail}` : ''}
                    </p>
                    {tenant.suspendedReason ? (
                      <p className="mt-1 text-xs text-danger">Lý do: {tenant.suspendedReason}</p>
                    ) : null}
                  </td>
                  <td className="px-4 py-4">
                    <span
                      className={`inline-flex rounded-[4px] px-2 py-0.5 text-xs font-medium ${
                        tenant.status === 'ACTIVE'
                          ? 'bg-success/10 text-success'
                          : tenant.status === 'PROVISIONING'
                            ? 'bg-warning/15 text-warning'
                            : 'bg-danger/10 text-danger'
                      }`}
                    >
                      {tenant.status === 'ACTIVE'
                        ? 'Hoạt động'
                        : tenant.status === 'PROVISIONING'
                          ? 'Chờ duyệt'
                          : 'Tạm khóa'}
                    </span>
                  </td>
                  <td className="px-4 py-4">
                    <div className="flex items-center gap-1.5">
                      <span className="inline-flex rounded-[4px] border border-border bg-surface-subtle px-2.5 py-0.5 text-xs font-semibold text-foreground">
                        {tenant.planCode}
                      </span>
                      {tenant.subscription.priceVndMonth > 0 ? (
                        <span className="text-xs font-medium tabular-nums text-foreground">
                          {tenant.subscription.priceVndMonth.toLocaleString('vi-VN')}đ/th
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">Miễn phí</span>
                      )}
                    </div>
                    {tenant.subscription.periodEnd ? (
                      <p
                        className={`mt-1 text-xs tabular-nums ${
                          tenant.subscription.renewalState === 'EXPIRED'
                            ? 'font-medium text-danger'
                            : tenant.subscription.renewalState === 'EXPIRING_SOON'
                              ? 'font-medium text-warning'
                              : 'text-muted-foreground'
                        }`}
                      >
                        {tenant.subscription.renewalState === 'EXPIRED'
                          ? `Quá hạn (${new Date(tenant.subscription.periodEnd).toLocaleDateString('vi-VN')})`
                          : `Hết hạn ${new Date(tenant.subscription.periodEnd).toLocaleDateString('vi-VN')}${
                              tenant.subscription.daysRemaining !== null
                                ? ` · còn ${tenant.subscription.daysRemaining} ngày`
                                : ''
                            }`}
                      </p>
                    ) : null}
                  </td>
                  <td className="px-4 py-4">
                    <div className="w-36">
                      <div className="flex justify-between text-xs tabular-nums">
                        <span>
                          {tenant.usage.vtonUsed}/{tenant.usage.maxVtonMonthly}
                        </span>
                        <span className="font-medium">{tenant.usage.vtonPct}%</span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-border">
                        <div
                          className={`h-full rounded-full ${
                            tenant.usage.alertLevel === 'EXHAUSTED_100'
                              ? 'bg-danger'
                              : tenant.usage.alertLevel === 'WARNING_80'
                                ? 'bg-warning'
                                : 'bg-accent'
                          }`}
                          style={{ width: `${tenant.usage.vtonPct}%` }}
                        />
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-4 text-xs tabular-nums text-muted-foreground">
                    <p>
                      GPU: {tenant.usage.gpuSecondsUsed}/{tenant.usage.maxGpuSeconds}s
                    </p>
                    <p className="mt-0.5">
                      LLM: {tenant.usage.llmTokensUsed.toLocaleString('vi-VN')} tokens
                    </p>
                  </td>
                  <td className="px-4 py-4 text-right">
                    <div className="inline-flex flex-wrap items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => void openTenantDetail(tenant)}
                        className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-[6px] border border-border bg-surface px-3 text-xs font-medium text-foreground transition-colors hover:bg-surface-subtle"
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        Chi tiết
                      </button>
                      {tenant.status === 'PROVISIONING' ? (
                        <>
                          <button
                            type="button"
                            onClick={() => openStatusModal(tenant, 'ACTIVE')}
                            className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-[6px] bg-accent px-3 text-xs font-medium text-accent-foreground transition-opacity hover:opacity-92"
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            Duyệt &amp; Kích hoạt
                          </button>
                          <button
                            type="button"
                            onClick={() => openStatusModal(tenant, 'SUSPENDED')}
                            className="inline-flex min-h-10 cursor-pointer items-center rounded-[6px] border border-danger/40 px-3 text-xs font-medium text-danger hover:bg-danger/10"
                          >
                            Từ chối
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setRenewTenant(tenant);
                              setRenewMonths(1);
                              setRenewResetUsage(true);
                              setRenewReason(
                                `Đã xác nhận thanh toán gia hạn gói ${tenant.planCode} cho cửa hàng ${tenant.name}`,
                              );
                            }}
                            className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-[6px] border border-accent/40 bg-accent/5 px-3 text-xs font-medium text-accent transition-colors hover:bg-accent/15"
                          >
                            <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                            Gia hạn
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setPlanModalTenant(tenant);
                              setNextPlanCode(tenant.planCode === 'PRO' ? 'FREE' : 'PRO');
                              setPlanReason('');
                              setResetUsage(false);
                            }}
                            className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-[6px] border border-border bg-surface px-3 text-xs font-medium text-foreground transition-colors hover:bg-surface-subtle"
                          >
                            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                            Đổi gói
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              openStatusModal(
                                tenant,
                                tenant.status === 'SUSPENDED' ? 'ACTIVE' : 'SUSPENDED',
                              )
                            }
                            className={`inline-flex min-h-10 cursor-pointer items-center rounded-[6px] border px-3 text-xs font-medium transition-colors ${
                              tenant.status === 'SUSPENDED'
                                ? 'border-success/40 text-success hover:bg-success/10'
                                : 'border-danger/40 text-danger hover:bg-danger/10'
                            }`}
                          >
                            {tenant.status === 'SUSPENDED' ? 'Mở khóa' : 'Tạm khóa'}
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Modal: Approve / Reject / Suspend / Reactivate Tenant */}
      {statusAction ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="status-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4"
        >
          <form
            onSubmit={handleConfirmStatus}
            className="w-full max-w-md rounded-[8px] border border-border bg-surface p-6 shadow-md"
          >
            <div className="flex items-center justify-between">
              <h2 id="status-modal-title" className="text-base font-semibold text-foreground">
                {statusAction.title}
              </h2>
              <button
                type="button"
                onClick={() => setStatusAction(null)}
                aria-label="Đóng hộp thoại"
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-[4px] text-muted-foreground hover:bg-surface-subtle"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              Thao tác này bắt buộc ghi rõ lý do và được lưu vĩnh viễn trong nhật ký kiểm toán hệ
              thống.
            </p>
            <div className="mt-4">
              <label htmlFor="statusReason" className="block text-sm font-medium text-foreground">
                Lý do thực hiện (tối thiểu 5 ký tự)
              </label>
              <textarea
                id="statusReason"
                required
                minLength={5}
                rows={3}
                value={statusReason}
                onChange={(e) => setStatusReason(e.target.value)}
                placeholder="Nhập lý do duyệt, từ chối hoặc tạm khóa cửa hàng..."
                className="mt-1.5 w-full rounded-[6px] border border-border bg-surface p-3 text-sm text-foreground focus:border-primary focus:outline-none"
              />
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setStatusAction(null)}
                className="min-h-11 cursor-pointer rounded-[6px] border border-border bg-surface px-4 text-sm font-medium text-foreground hover:bg-surface-subtle"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={submitting}
                className={`min-h-11 cursor-pointer rounded-[6px] px-5 text-sm font-medium text-white disabled:opacity-60 ${
                  statusAction.nextStatus === 'ACTIVE' ? 'bg-accent' : 'bg-danger'
                }`}
              >
                {submitting ? 'Đang xử lý...' : statusAction.confirmLabel}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {/* Modal: Update Plan FREE / PRO */}
      {planModalTenant ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="plan-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4"
        >
          <form
            onSubmit={handleConfirmPlan}
            className="w-full max-w-md rounded-[8px] border border-border bg-surface p-6 shadow-md"
          >
            <div className="flex items-center justify-between">
              <h2 id="plan-modal-title" className="text-base font-semibold text-foreground">
                Cấu hình gói cho {planModalTenant.name}
              </h2>
              <button
                type="button"
                onClick={() => setPlanModalTenant(null)}
                aria-label="Đóng hộp thoại"
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-[4px] text-muted-foreground hover:bg-surface-subtle"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5" role="radiogroup" aria-label="Chọn gói">
              {(
                [
                  { code: 'FREE', title: 'Gói FREE', desc: '50 SP · 20 VTON/tháng' },
                  { code: 'PRO', title: 'Gói PRO', desc: '1.000 SP · 200 VTON/tháng' },
                ] as const
              ).map((plan) => (
                <button
                  key={plan.code}
                  type="button"
                  role="radio"
                  aria-checked={nextPlanCode === plan.code}
                  onClick={() => setNextPlanCode(plan.code)}
                  className={`cursor-pointer rounded-[6px] border p-3.5 text-left transition-colors ${
                    nextPlanCode === plan.code
                      ? 'border-primary bg-surface-subtle ring-1 ring-primary'
                      : 'border-border bg-surface hover:bg-surface-subtle'
                  }`}
                >
                  <p className="text-sm font-semibold text-foreground">{plan.title}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{plan.desc}</p>
                </button>
              ))}
            </div>

            <div className="mt-4">
              <label htmlFor="planReason" className="block text-sm font-medium text-foreground">
                Ghi chú cập nhật gói
              </label>
              <input
                id="planReason"
                type="text"
                required
                minLength={3}
                value={planReason}
                onChange={(e) => setPlanReason(e.target.value)}
                placeholder="Ví dụ: Gia hạn gói PRO chu kỳ tháng 12"
                className="mt-1.5 min-h-11 w-full rounded-[6px] border border-border bg-surface px-3.5 text-sm text-foreground focus:border-primary focus:outline-none"
              />
            </div>

            <label className="mt-3 flex min-h-11 cursor-pointer items-center gap-2.5 text-xs text-muted-foreground">
              <input
                type="checkbox"
                checked={resetUsage}
                onChange={(e) => setResetUsage(e.target.checked)}
                className="h-4 w-4 rounded border-border accent-primary"
              />
              <span>Đặt lại bộ đếm hạn mức VTON &amp; LLM về 0 cho chu kỳ mới</span>
            </label>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPlanModalTenant(null)}
                className="min-h-11 cursor-pointer rounded-[6px] border border-border bg-surface px-4 text-sm font-medium text-foreground hover:bg-surface-subtle"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-11 cursor-pointer rounded-[6px] bg-primary px-5 text-sm font-medium text-primary-foreground disabled:opacity-60"
              >
                {submitting ? 'Đang lưu...' : 'Lưu cấu hình gói'}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {/* Modal: Renew SaaS Subscription (+1 / 3 / 6 / 12 months) */}
      {renewTenant ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="renew-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4"
        >
          <form
            onSubmit={handleConfirmRenew}
            className="w-full max-w-md rounded-[8px] border border-border bg-surface p-6 shadow-md"
          >
            <div className="flex items-center justify-between">
              <h2 id="renew-modal-title" className="text-base font-semibold text-foreground">
                Gia hạn hợp đồng thuê · {renewTenant.name}
              </h2>
              <button
                type="button"
                onClick={() => setRenewTenant(null)}
                aria-label="Đóng hộp thoại"
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-[4px] text-muted-foreground hover:bg-surface-subtle"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <p className="mt-2 text-xs text-muted-foreground">
              Gói hiện tại: <strong className="text-foreground">{renewTenant.planCode}</strong> (
              {renewTenant.subscription.priceVndMonth.toLocaleString('vi-VN')} ₫/tháng)
              {renewTenant.subscription.periodEnd
                ? ` · Hết hạn hiện tại: ${new Date(renewTenant.subscription.periodEnd).toLocaleDateString('vi-VN')}`
                : ''}
            </p>

            <div className="mt-4 grid grid-cols-4 gap-2" role="radiogroup" aria-label="Số tháng gia hạn">
              {([1, 3, 6, 12] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={renewMonths === m}
                  onClick={() => setRenewMonths(m)}
                  className={`min-h-11 cursor-pointer rounded-[6px] border text-xs font-semibold transition-colors ${
                    renewMonths === m
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-surface text-foreground hover:bg-surface-subtle'
                  }`}
                >
                  +{m} tháng
                </button>
              ))}
            </div>

            <div className="mt-3 rounded-[6px] border border-border bg-surface-subtle px-3.5 py-2.5 text-xs">
              <span className="text-muted-foreground">Phí thuê dự kiến cho chu kỳ gia hạn: </span>
              <strong className="font-semibold tabular-nums text-foreground">
                {(renewTenant.subscription.priceVndMonth * renewMonths).toLocaleString('vi-VN')} ₫
              </strong>
            </div>

            <div className="mt-4">
              <label htmlFor="renewReason" className="block text-sm font-medium text-foreground">
                Ghi chú thanh toán / Mã giao dịch (lưu audit_logs)
              </label>
              <input
                id="renewReason"
                type="text"
                required
                minLength={5}
                value={renewReason}
                onChange={(e) => setRenewReason(e.target.value)}
                className="mt-1.5 min-h-11 w-full rounded-[6px] border border-border bg-surface px-3.5 text-sm text-foreground focus:border-primary focus:outline-none"
              />
            </div>

            <label className="mt-3 flex min-h-11 cursor-pointer items-center gap-2.5 text-xs text-muted-foreground">
              <input
                type="checkbox"
                checked={renewResetUsage}
                onChange={(e) => setRenewResetUsage(e.target.checked)}
                className="h-4 w-4 rounded border-border accent-primary"
              />
              <span>Đặt lại hạn mức VTON, GPU &amp; LLM về 0 cho chu kỳ thuê mới</span>
            </label>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenewTenant(null)}
                className="min-h-11 cursor-pointer rounded-[6px] border border-border bg-surface px-4 text-sm font-medium text-foreground hover:bg-surface-subtle"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-11 cursor-pointer rounded-[6px] bg-primary px-5 text-sm font-medium text-primary-foreground disabled:opacity-60"
              >
                {submitting ? 'Đang gia hạn...' : `Xác nhận gia hạn +${renewMonths} tháng`}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {/* Modal: Super Admin Direct Shop Creation + Shareable Handoff */}
      {createOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-tenant-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4"
        >
          <div className="w-full max-w-lg rounded-[8px] border border-border bg-surface p-6 shadow-md">
            <div className="flex items-center justify-between">
              <h2 id="create-tenant-title" className="text-base font-semibold text-foreground">
                {handoff ? 'Đã cấp cửa hàng & tài khoản thành công' : 'Tạo cửa hàng & cấp tài khoản chủ shop'}
              </h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                aria-label="Đóng hộp thoại"
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-[4px] text-muted-foreground hover:bg-surface-subtle"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {handoff ? (
              <div className="mt-4 space-y-4">
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Cửa hàng đã được kích hoạt ở trạng thái <strong className="text-success">ACTIVE</strong>. Sao chép thông tin bên dưới để gửi cho khách thuê:
                </p>
                <div className="space-y-2 rounded-[6px] border border-border bg-surface-subtle p-4 font-mono text-xs text-foreground">
                  <p>Cửa hàng: {handoff.shopName} (Gói {handoff.planCode})</p>
                  <p>Storefront: /s/{handoff.slug}</p>
                  <p>Đăng nhập: /login (slug: {handoff.slug})</p>
                  <p>Email: {handoff.email}</p>
                  <p>Mật khẩu: {handoff.password}</p>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => void copyHandoffInfo()}
                    className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-[6px] bg-primary px-4 text-sm font-medium text-primary-foreground"
                  >
                    {copiedHandoff ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    {copiedHandoff ? 'Đã sao chép' : 'Sao chép thông tin bàn giao'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCreateOpen(false)}
                    className="min-h-11 cursor-pointer rounded-[6px] border border-border bg-surface px-4 text-sm font-medium text-foreground"
                  >
                    Đóng
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleCreateDirect} className="mt-4 space-y-3.5">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="saShopName" className="block text-xs font-medium text-foreground">
                      Tên cửa hàng
                    </label>
                    <input
                      id="saShopName"
                      required
                      minLength={2}
                      value={newShopName}
                      onChange={(e) => {
                        setNewShopName(e.target.value);
                        if (!newSlugTouched) setNewSlug(slugify(e.target.value));
                      }}
                      placeholder="Linen Atelier"
                      className="mt-1 min-h-10 w-full rounded-[6px] border border-border bg-surface px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="saSlug" className="block text-xs font-medium text-foreground">
                      Đường dẫn (slug)
                    </label>
                    <input
                      id="saSlug"
                      required
                      minLength={3}
                      value={newSlug}
                      onChange={(e) => {
                        setNewSlugTouched(true);
                        setNewSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''));
                      }}
                      placeholder="linen-atelier"
                      className="mt-1 min-h-10 w-full rounded-[6px] border border-border bg-surface px-3 font-mono text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="saOwner" className="block text-xs font-medium text-foreground">
                      Họ tên chủ shop
                    </label>
                    <input
                      id="saOwner"
                      required
                      minLength={2}
                      value={newFullName}
                      onChange={(e) => setNewFullName(e.target.value)}
                      placeholder="Nguyễn Văn A"
                      className="mt-1 min-h-10 w-full rounded-[6px] border border-border bg-surface px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="saPhone" className="block text-xs font-medium text-foreground">
                      Số điện thoại
                    </label>
                    <input
                      id="saPhone"
                      required
                      value={newPhone}
                      onChange={(e) => setNewPhone(e.target.value)}
                      placeholder="0912345678"
                      className="mt-1 min-h-10 w-full rounded-[6px] border border-border bg-surface px-3 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="saEmail" className="block text-xs font-medium text-foreground">
                      Email đăng nhập
                    </label>
                    <input
                      id="saEmail"
                      type="email"
                      required
                      value={newEmail}
                      onChange={(e) => setNewEmail(e.target.value)}
                      placeholder="owner@linen-atelier.vn"
                      className="mt-1 min-h-10 w-full rounded-[6px] border border-border bg-surface px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="saPass" className="block text-xs font-medium text-foreground">
                      Mật khẩu cấp tạm (&gt;= 8 ký tự)
                    </label>
                    <input
                      id="saPass"
                      type="text"
                      required
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="ShopPass2026"
                      className="mt-1 min-h-10 w-full rounded-[6px] border border-border bg-surface px-3 font-mono text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 pt-1" role="radiogroup" aria-label="Chọn gói kích hoạt">
                  {(['PRO', 'FREE'] as const).map((code) => (
                    <button
                      key={code}
                      type="button"
                      role="radio"
                      aria-checked={newPlanCode === code}
                      onClick={() => setNewPlanCode(code)}
                      className={`min-h-10 cursor-pointer rounded-[6px] border px-3 text-xs font-semibold ${
                        newPlanCode === code
                          ? 'border-primary bg-surface-subtle text-primary ring-1 ring-primary'
                          : 'border-border bg-surface text-muted-foreground'
                      }`}
                    >
                      Kích hoạt gói {code}
                    </button>
                  ))}
                </div>

                <div className="flex justify-end gap-2 pt-3">
                  <button
                    type="button"
                    onClick={() => setCreateOpen(false)}
                    className="min-h-11 cursor-pointer rounded-[6px] border border-border bg-surface px-4 text-sm font-medium text-foreground"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="min-h-11 cursor-pointer rounded-[6px] bg-primary px-5 text-sm font-medium text-primary-foreground disabled:opacity-60"
                  >
                    {submitting ? 'Đang khởi tạo...' : 'Tạo & Kích hoạt ngay'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      ) : null}

      {/* Slide-over Drawer: Tenant Detail & Owner Password Reset */}
      {detailOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="tenant-detail-title"
          className="fixed inset-0 z-50 flex justify-end bg-foreground/40"
        >
          <div className="flex h-full w-full max-w-xl flex-col border-l border-border bg-surface shadow-md">
            <div className="flex items-center justify-between border-b border-border px-6 py-4">
              <div>
                <h2 id="tenant-detail-title" className="text-base font-semibold text-foreground">
                  {detailData ? `Hồ sơ cửa hàng · ${detailData.name}` : 'Đang tải hồ sơ cửa hàng'}
                </h2>
                {detailData ? (
                  <p className="mt-0.5 font-mono text-xs text-muted-foreground">
                    /s/{detailData.slug} · Mã đơn {detailData.orderPrefix} · Gói {detailData.plan.code}
                  </p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => setDetailOpen(false)}
                aria-label="Đóng ngăn chi tiết"
                className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-[6px] text-muted-foreground hover:bg-surface-subtle"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
              {detailLoading || !detailData ? (
                <div className="flex items-center justify-center gap-2 py-20 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Đang tải dữ liệu định mức và bảo mật...
                </div>
              ) : (
                <>
                  {/* Subscription Contract & Billing Summary */}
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
                    <div className="mt-2.5 grid grid-cols-2 gap-3 text-xs">
                      <div className="rounded-[6px] bg-surface-subtle p-3">
                        <p className="text-muted-foreground">Phí thuê gói {detailData.plan.code}</p>
                        <p className="mt-1 text-sm font-semibold tabular-nums text-foreground">
                          {detailData.subscription.priceVndMonth.toLocaleString('vi-VN')} ₫/tháng
                        </p>
                      </div>
                      <div className="rounded-[6px] bg-surface-subtle p-3">
                        <p className="text-muted-foreground">Hạn hợp đồng hiện tại</p>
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
                        Mức sử dụng so với gói {detailData.plan.code}
                      </h3>
                      <span className="rounded-[4px] border border-border bg-surface px-2 py-0.5 text-[11px] font-medium text-foreground">
                        {detailData.status}
                      </span>
                    </div>
                    <div className="mt-3.5 grid grid-cols-2 gap-3 text-xs">
                      {[
                        {
                          label: 'Sản phẩm',
                          used: detailData.usage.productCount,
                          max: detailData.plan.maxProducts,
                        },
                        {
                          label: 'Nhân sự cửa hàng',
                          used: detailData.usage.staffCount,
                          max: detailData.plan.maxStaff,
                        },
                        {
                          label: 'VTON tháng này',
                          used: detailData.usage.vtonUsed,
                          max: detailData.plan.maxVtonMonthly,
                        },
                        {
                          label: 'GPU giây / tháng',
                          used: detailData.usage.gpuSecondsUsed,
                          max: detailData.plan.maxGpuSeconds,
                        },
                      ].map((metric) => {
                        const pct =
                          metric.max > 0 ? Math.min(100, Math.round((metric.used / metric.max) * 100)) : 0;
                        return (
                          <div
                            key={metric.label}
                            className="rounded-[6px] border border-border bg-surface p-3"
                          >
                            <div className="flex items-center justify-between text-muted-foreground">
                              <span>{metric.label}</span>
                              <span className="font-semibold tabular-nums text-foreground">
                                {metric.used.toLocaleString('vi-VN')}/
                                {metric.max.toLocaleString('vi-VN')}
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

                  {/* VietQR Payment Readiness (No Private Orders / Zero Secrets) */}
                  <section className="rounded-[8px] border border-border bg-surface p-4">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Trạng thái thanh toán VietQR
                    </h3>
                    <div className="mt-2 flex items-center justify-between text-sm">
                      <span className="text-foreground">
                        {detailData.vietqrConfigured
                          ? `Đã cấu hình ${detailData.bankCode ?? 'Ngân hàng'} · ${detailData.maskedBankAccount ?? '****'}`
                          : 'Chưa cấu hình tài khoản ngân hàng nhận tiền'}
                      </span>
                      <span
                        className={`rounded-[4px] px-2 py-0.5 text-xs font-medium ${
                          detailData.vietqrConfigured
                            ? 'bg-success/10 text-success'
                            : 'bg-warning/15 text-warning'
                        }`}
                      >
                        {detailData.vietqrConfigured ? 'Sẵn sàng' : 'Chưa bật'}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-muted-foreground">
                      Super Admin chỉ xem trạng thái kỹ thuật và số tài khoản đã ẩn — tuyệt đối
                      không truy cập đơn hàng hay dữ liệu khách mua riêng của shop.
                    </p>
                  </section>

                  {/* Support: Customize Tenant Storefront Theme (theme_config JSONB) */}
                  <section className="rounded-[8px] border border-border bg-surface p-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Palette className="h-4 w-4 text-primary" aria-hidden="true" />
                        <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          Hỗ trợ chỉnh giao diện cửa hàng (theme_config)
                        </h3>
                      </div>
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
                        Mặc định trung tính
                      </button>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                      Chỉ áp dụng riêng cho <span className="font-mono text-foreground">/s/{detailData.slug}</span> — không ảnh hưởng cửa hàng khác và được ghi vết vào{' '}
                      <span className="font-mono">audit_logs</span>.
                    </p>

                    {/* Mini Live Preview + WCAG Contrast Guard */}
                    {(() => {
                      const ratioSurface = computeContrastRatio(themePrimary, themeSurface);
                      const isDarkSurface = relativeLuminance(themeSurface) < 0.2;
                      const previewText = isDarkSurface ? '#F8FAFC' : '#18181B';
                      const wcagPass = ratioSurface >= 4.5;
                      return (
                        <div className="mt-3 space-y-2">
                          <div
                            className="flex items-center justify-between rounded-[6px] border border-border px-3.5 py-2.5"
                            style={{ backgroundColor: themeSurface, color: previewText }}
                          >
                            <div>
                              <p className="text-xs font-semibold tracking-wide uppercase">
                                {detailData.name}
                              </p>
                              <p className="text-[11px] opacity-75">
                                {themeHeroHeadline.trim() || 'Giao diện cửa hàng trực tiếp'}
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
                              wcagPass
                                ? 'bg-success/10 text-success'
                                : 'bg-warning/15 text-warning'
                            }`}
                          >
                            <span>
                              Kiểm tra tương phản WCAG (Chủ đạo / Nền):{' '}
                              <strong className="tabular-nums">{ratioSurface}:1</strong>
                            </span>
                            <span className="font-medium">
                              {wcagPass ? 'Đạt chuẩn (>= 4.5:1)' : 'Cảnh báo: tương phản thấp'}
                            </span>
                          </div>
                        </div>
                      );
                    })()}

                    <form onSubmit={handleSaveTenantTheme} className="mt-3 space-y-3">
                      <div className="grid grid-cols-3 gap-2.5">
                        {[
                          {
                            id: 'themePrimary',
                            label: 'Màu chủ đạo',
                            val: themePrimary,
                            set: setThemePrimary,
                          },
                          {
                            id: 'themeAccent',
                            label: 'Màu nhấn AI/AR',
                            val: themeAccent,
                            set: setThemeAccent,
                          },
                          {
                            id: 'themeSurface',
                            label: 'Màu nền Surface',
                            val: themeSurface,
                            set: setThemeSurface,
                          },
                        ].map((field) => (
                          <div key={field.id}>
                            <label
                              htmlFor={field.id}
                              className="block text-[11px] font-medium text-foreground"
                            >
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
                          <label
                            htmlFor="themeFontSelect"
                            className="block text-[11px] font-medium text-foreground"
                          >
                            Phông chữ
                          </label>
                          <select
                            id="themeFontSelect"
                            value={themeFont}
                            onChange={(e) =>
                              setThemeFont(
                                e.target.value as 'Be Vietnam Pro' | 'Inter' | 'Space Grotesk',
                              )
                            }
                            className="mt-1 min-h-10 w-full rounded-[6px] border border-border bg-surface px-2.5 text-xs text-foreground focus:border-primary focus:outline-none"
                          >
                            <option value="Be Vietnam Pro">Be Vietnam Pro</option>
                            <option value="Inter">Inter</option>
                            <option value="Space Grotesk">Space Grotesk</option>
                          </select>
                        </div>
                        <div>
                          <span className="block text-[11px] font-medium text-foreground">
                            Nền nhanh (Sáng / Tối)
                          </span>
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
                        <label
                          htmlFor="themeHeroHeadline"
                          className="block text-[11px] font-medium text-foreground"
                        >
                          Tiêu đề Hero (tùy chọn)
                        </label>
                        <input
                          id="themeHeroHeadline"
                          type="text"
                          maxLength={140}
                          value={themeHeroHeadline}
                          onChange={(e) => setThemeHeroHeadline(e.target.value)}
                          placeholder="Ví dụ: Bộ sưu tập Thu Đông tối giản"
                          className="mt-1 min-h-10 w-full rounded-[6px] border border-border bg-surface px-3 text-xs text-foreground focus:border-primary focus:outline-none"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label
                            htmlFor="themeLogoUrl"
                            className="block text-[11px] font-medium text-foreground"
                          >
                            Logo URL (tùy chọn)
                          </label>
                          <input
                            id="themeLogoUrl"
                            type="text"
                            maxLength={500}
                            value={themeLogoUrl}
                            onChange={(e) => setThemeLogoUrl(e.target.value)}
                            placeholder="https://.../logo.png"
                            className="mt-1 min-h-10 w-full rounded-[6px] border border-border bg-surface px-3 font-mono text-[11px] text-foreground focus:border-primary focus:outline-none"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="themeBannerUrl"
                            className="block text-[11px] font-medium text-foreground"
                          >
                            Banner URL (tùy chọn)
                          </label>
                          <input
                            id="themeBannerUrl"
                            type="text"
                            maxLength={500}
                            value={themeBannerUrl}
                            onChange={(e) => setThemeBannerUrl(e.target.value)}
                            placeholder="/images/storefront/hero-editorial.jpg"
                            className="mt-1 min-h-10 w-full rounded-[6px] border border-border bg-surface px-3 font-mono text-[11px] text-foreground focus:border-primary focus:outline-none"
                          />
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="themeSupportReason"
                          className="block text-[11px] font-medium text-foreground"
                        >
                          Lý do hỗ trợ chỉnh giao diện (bắt buộc lưu audit_logs)
                        </label>
                        <input
                          id="themeSupportReason"
                          type="text"
                          required
                          minLength={5}
                          value={themeReason}
                          onChange={(e) => setThemeReason(e.target.value)}
                          placeholder="Ví dụ: Hỗ trợ chủ shop đổi màu thương hiệu theo yêu cầu qua Zalo"
                          className="mt-1 min-h-10 w-full rounded-[6px] border border-border bg-surface px-3 text-xs text-foreground focus:border-primary focus:outline-none"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={themeSubmitting}
                        className="min-h-11 w-full cursor-pointer rounded-[6px] border border-primary bg-primary px-4 text-xs font-medium text-primary-foreground disabled:opacity-60"
                      >
                        {themeSubmitting
                          ? 'Đang lưu giao diện...'
                          : 'Lưu giao diện riêng cho cửa hàng này'}
                      </button>
                    </form>
                  </section>

                  {/* Owner Profile & Password Reset */}
                  <section className="rounded-[8px] border border-border bg-surface p-4">
                    <div className="flex items-center gap-2">
                      <KeyRound className="h-4 w-4 text-primary" aria-hidden="true" />
                      <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Tài khoản chủ cửa hàng &amp; Cấp lại mật khẩu tạm
                      </h3>
                    </div>

                    {detailData.owner ? (
                      <div className="mt-2.5 rounded-[6px] bg-surface-subtle p-3 text-xs">
                        <p className="font-semibold text-foreground">{detailData.owner.fullName}</p>
                        <p className="mt-0.5 font-mono text-muted-foreground">
                          {detailData.owner.email}
                          {detailData.owner.phone ? ` · ${detailData.owner.phone}` : ''}
                        </p>
                      </div>
                    ) : (
                      <p className="mt-2 text-xs text-muted-foreground">
                        Chưa tìm thấy thành viên TENANT_ADMIN đang hoạt động.
                      </p>
                    )}

                    {resetHandoff ? (
                      <div className="mt-3 space-y-2.5 rounded-[6px] border border-success/40 bg-success/5 p-3.5 text-xs">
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
                      <form onSubmit={handleResetOwnerPassword} className="mt-3 space-y-3">
                        <div>
                          <label
                            htmlFor="resetOwnerPass"
                            className="block text-xs font-medium text-foreground"
                          >
                            Mật khẩu tạm mới (tối thiểu 8 ký tự, gồm chữ và số)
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
                          <label
                            htmlFor="resetOwnerReason"
                            className="block text-xs font-medium text-foreground"
                          >
                            Lý do cấp lại mật khẩu (lưu audit_logs)
                          </label>
                          <input
                            id="resetOwnerReason"
                            type="text"
                            required
                            minLength={5}
                            value={resetPassReason}
                            onChange={(e) => setResetPassReason(e.target.value)}
                            placeholder="Ví dụ: Chủ shop quên mật khẩu, đã xác minh qua SĐT"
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
                  </section>

                  {/* Recent Tenant Audit Logs */}
                  <section className="rounded-[8px] border border-border bg-surface p-4">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Nhật ký kiểm toán gần nhất ({detailData.recentAuditLogs.length})
                    </h3>
                    {detailData.recentAuditLogs.length === 0 ? (
                      <p className="mt-2.5 text-xs text-muted-foreground">
                        Chưa có bản ghi kiểm toán nào cho cửa hàng này.
                      </p>
                    ) : (
                      <ul className="mt-3 divide-y divide-border text-xs">
                        {detailData.recentAuditLogs.map((log) => (
                          <li key={log.id} className="py-2.5 first:pt-0 last:pb-0">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono font-medium text-foreground">
                                {log.action}
                              </span>
                              <span className="tabular-nums text-muted-foreground">
                                {new Date(log.createdAt).toLocaleString('vi-VN', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                  day: '2-digit',
                                  month: '2-digit',
                                })}
                              </span>
                            </div>
                            <p className="mt-0.5 text-muted-foreground">
                              {log.actorRole}
                              {log.reason ? ` · ${log.reason}` : ''}
                            </p>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                </>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </SuperAdminShell>
  );
}
