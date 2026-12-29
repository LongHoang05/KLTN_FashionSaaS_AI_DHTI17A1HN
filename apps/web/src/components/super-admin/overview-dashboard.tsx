'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CalendarClock,
  Cpu,
  HardDrive,
  Layers,
  RefreshCw,
  Wallet,
} from 'lucide-react';
import {
  FALLBACK_OVERVIEW,
  fetchPlatformOverview,
  type PlatformOverviewData,
} from './super-admin-api';
import { SuperAdminShell } from './super-admin-shell';

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function SuperAdminOverviewDashboard() {
  const [data, setData] = useState<PlatformOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [previewNotice, setPreviewNotice] = useState<string | null>(null);

  async function loadOverview() {
    setLoading(true);
    setPreviewNotice(null);
    try {
      const live = await fetchPlatformOverview();
      setData(live);
    } catch {
      setData(FALLBACK_OVERVIEW);
      setPreviewNotice(
        'Đang hiển thị dữ liệu mẫu để xem trước (cần đăng nhập quyền Super Admin và bật PostgreSQL để đọc số liệu trực tiếp).',
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadOverview();
  }, []);

  const overview = data ?? FALLBACK_OVERVIEW;
  const billing = overview.billing ?? FALLBACK_OVERVIEW.billing;

  return (
    <SuperAdminShell
      title="Tổng quan nền tảng"
      subtitle="Theo dõi doanh thu thuê bao SaaS, hợp đồng sắp hết hạn, hàng đợi GPU thử đồ AI, VRAM và nhật ký hệ thống."
      action={
        <button
          type="button"
          onClick={() => void loadOverview()}
          disabled={loading}
          className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-[6px] border border-border bg-surface px-4 text-sm font-medium text-foreground transition-colors hover:bg-surface-subtle disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          Làm mới số liệu
        </button>
      }
    >
      {previewNotice ? (
        <div
          role="status"
          className="mb-6 flex items-start gap-2.5 rounded-[8px] border border-warning/40 bg-warning/10 px-4 py-3 text-xs text-warning"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{previewNotice}</span>
        </div>
      ) : null}

      {/* SaaS Subscription Revenue & Renewal Strip */}
      <section
        aria-label="Doanh thu thuê bao SaaS"
        className="mb-4 grid grid-cols-1 gap-4 lg:grid-cols-3"
      >
        <div className="rounded-[8px] border border-border bg-surface p-5 lg:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Wallet className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>Doanh thu cho thuê phần mềm hàng tháng (MRR)</span>
              </div>
              <p className="mt-2.5 text-3xl font-semibold tabular-nums text-foreground">
                {billing.mrrVnd.toLocaleString('vi-VN')} ₫
                <span className="ml-2 text-sm font-normal text-muted-foreground">/ tháng</span>
              </p>
              <p className="mt-1.5 text-xs text-muted-foreground">
                Ước tính doanh thu năm (ARR):{' '}
                <strong className="font-semibold tabular-nums text-foreground">
                  {billing.arrVnd.toLocaleString('vi-VN')} ₫
                </strong>{' '}
                · Từ {billing.paidActiveTenants} cửa hàng trả phí đang hoạt động
              </p>
            </div>
            <Link
              href="/super-admin/plans"
              className="inline-flex min-h-10 items-center rounded-[6px] border border-border bg-surface-subtle px-3.5 text-xs font-medium text-foreground transition-colors hover:bg-border/40"
            >
              Chỉnh giá gói thuê
            </Link>
          </div>
        </div>

        <div className="rounded-[8px] border border-border bg-surface p-5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Tình trạng hợp đồng thuê</span>
            <CalendarClock className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          </div>
          <div className="mt-3 flex items-baseline gap-4">
            <div>
              <p
                className={`text-2xl font-semibold tabular-nums ${
                  billing.expiringSoonCount > 0 ? 'text-warning' : 'text-foreground'
                }`}
              >
                {billing.expiringSoonCount}
              </p>
              <p className="text-xs text-muted-foreground">Sắp hết hạn (&le; 7 ngày)</p>
            </div>
            <div className="h-8 w-px bg-border" />
            <div>
              <p
                className={`text-2xl font-semibold tabular-nums ${
                  billing.expiredCount > 0 ? 'text-danger' : 'text-foreground'
                }`}
              >
                {billing.expiredCount}
              </p>
              <p className="text-xs text-muted-foreground">Quá hạn thuê</p>
            </div>
          </div>
          <Link
            href="/super-admin/tenants"
            className="mt-2.5 inline-block text-xs font-medium text-primary underline-offset-4 hover:underline"
          >
            Xem hạn hợp đồng &amp; gia hạn →
          </Link>
        </div>
      </section>

      {/* 4 Flat KPI Cards */}
      <section aria-label="Chỉ số nền tảng" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-[8px] border border-border bg-surface p-5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Cửa hàng hoạt động</span>
            <Building2 className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          </div>
          <p className="mt-3 text-3xl font-semibold tabular-nums text-foreground">
            {overview.tenants.active}
            <span className="ml-1.5 text-sm font-normal text-muted-foreground">
              / {overview.tenants.total}
            </span>
          </p>
          <p className="mt-1.5 text-xs text-muted-foreground">
            {overview.tenants.proCount} gói PRO, {overview.tenants.freeCount} gói FREE
            {overview.tenants.provisioning > 0 ? (
              <Link
                href="/super-admin/tenants"
                className="ml-1.5 font-semibold text-warning underline-offset-2 hover:underline"
              >
                · {overview.tenants.provisioning} chờ duyệt
              </Link>
            ) : null}
            {overview.tenants.suspended > 0 ? `, ${overview.tenants.suspended} tạm khóa` : ''}
          </p>
        </div>

        <div className="rounded-[8px] border border-border bg-surface p-5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Hàng đợi VTON (Redis)</span>
            <Layers className="h-4 w-4 text-accent" aria-hidden="true" />
          </div>
          <p className="mt-3 text-3xl font-semibold tabular-nums text-foreground">
            {overview.vtonQueue.queued + overview.vtonQueue.processing}
          </p>
          <p className="mt-1.5 text-xs text-muted-foreground">
            {overview.vtonQueue.processing} đang xử lý, {overview.vtonQueue.queued} đang chờ · Cache
            Hit {overview.vtonQueue.cacheHitRatePct}%
          </p>
        </div>

        <div className="rounded-[8px] border border-border bg-surface p-5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>VRAM GPU đỉnh (24 giờ)</span>
            <HardDrive className="h-4 w-4 text-accent" aria-hidden="true" />
          </div>
          <p className="mt-3 text-3xl font-semibold tabular-nums text-foreground">
            {(overview.aiResources24h.peakVramMb / 1024).toFixed(1)}
            <span className="ml-1 text-sm font-normal text-muted-foreground">GB</span>
          </p>
          <p className="mt-1.5 text-xs text-muted-foreground">
            Tổng {overview.aiResources24h.totalGpuSeconds.toFixed(1)} giây GPU ·{' '}
            {overview.aiResources24h.totalTokensGenerated.toLocaleString('vi-VN')} tokens LLM
          </p>
        </div>

        <div className="rounded-[8px] border border-border bg-surface p-5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Tỷ lệ lỗi AI (24 giờ)</span>
            <Cpu className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          </div>
          <p
            className={`mt-3 text-3xl font-semibold tabular-nums ${
              overview.aiResources24h.errorRatePct >= 5 ? 'text-danger' : 'text-foreground'
            }`}
          >
            {overview.aiResources24h.errorRatePct}%
          </p>
          <p className="mt-1.5 text-xs text-muted-foreground">
            {overview.aiResources24h.errorCount} lỗi / {overview.aiResources24h.totalCalls} lượt gọi
            AI tự host
          </p>
        </div>
      </section>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Top Tenants by Compute Quota */}
        <section className="rounded-[8px] border border-border bg-surface p-6 xl:col-span-7">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-foreground">
                Mức tiêu thụ hạn mức theo cửa hàng
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Cảnh báo vàng khi đạt từ 80% và đỏ khi đạt 100% hạn mức tháng.
              </p>
            </div>
            <Link
              href="/super-admin/tenants"
              className="text-xs font-medium text-primary underline-offset-4 hover:underline"
            >
              Quản lý tất cả
            </Link>
          </div>

          <div className="mt-5 space-y-4">
            {overview.topTenantsByUsage.map((tenant) => {
              const barColor =
                tenant.usage.alertLevel === 'EXHAUSTED_100'
                  ? 'bg-danger'
                  : tenant.usage.alertLevel === 'WARNING_80'
                    ? 'bg-warning'
                    : 'bg-accent';

              return (
                <div
                  key={tenant.id}
                  className="rounded-[6px] border border-border bg-surface-subtle p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-foreground">{tenant.name}</span>
                      <span className="font-mono text-xs text-muted-foreground">
                        /{tenant.slug}
                      </span>
                      <span className="rounded-[4px] border border-border bg-surface px-2 py-0.5 text-[11px] font-medium text-foreground">
                        {tenant.planCode}
                      </span>
                    </div>
                    <span className="text-xs font-semibold tabular-nums text-foreground">
                      VTON: {tenant.usage.vtonUsed}/{tenant.usage.maxVtonMonthly} ({tenant.usage.vtonPct}%)
                    </span>
                  </div>

                  <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-border">
                    <div
                      className={`h-full rounded-full transition-all ${barColor}`}
                      style={{ width: `${tenant.usage.vtonPct}%` }}
                    />
                  </div>

                  <div className="mt-2 flex flex-wrap justify-between gap-2 text-xs text-muted-foreground">
                    <span className="tabular-nums">
                      GPU: {tenant.usage.gpuSecondsUsed}/{tenant.usage.maxGpuSeconds}s
                    </span>
                    <span className="tabular-nums">
                      LLM: {tenant.usage.llmTokensUsed.toLocaleString('vi-VN')}/
                      {tenant.usage.maxLlmTokens.toLocaleString('vi-VN')} tokens
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Recent Audit Logs */}
        <section className="rounded-[8px] border border-border bg-surface p-6 xl:col-span-5">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-foreground">Hoạt động quản trị gần đây</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Ghi vết tự động mọi thao tác đổi gói và khóa/mở cửa hàng.
              </p>
            </div>
            <Link
              href="/super-admin/audit-logs"
              className="text-xs font-medium text-primary underline-offset-4 hover:underline"
            >
              Xem chi tiết
            </Link>
          </div>

          {overview.recentAuditLogs.length === 0 ? (
            <p className="mt-6 text-sm text-muted-foreground">Chưa có nhật ký quản trị nào.</p>
          ) : (
            <ul className="mt-5 divide-y divide-border">
              {overview.recentAuditLogs.map((log) => (
                <li key={log.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-medium text-foreground">
                      {log.action}
                    </span>
                    <span className="text-[11px] tabular-nums text-muted-foreground">
                      {formatTime(log.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {log.tenantSlug ? `Cửa hàng ${log.tenantSlug}` : 'Toàn hệ thống'}
                    {log.reason ? ` — ${log.reason}` : ''}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </SuperAdminShell>
  );
}
