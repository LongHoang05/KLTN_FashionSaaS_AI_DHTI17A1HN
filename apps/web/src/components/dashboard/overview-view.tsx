'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Bell, Download, RefreshCcw } from 'lucide-react';
import {
  AuthQuotaGuardBanner,
  Button,
  EmptyState,
  ErrorFallbackState,
  Input,
  Modal,
  Skeleton,
} from '@/components/ui';
import { formatVnd } from '@/lib/format';
import { merchantFetch, type MerchantOverviewData } from './dashboard-api';
import { useDashboardSession } from './dashboard-context';

const STATUS_BADGE_MAP: Record<string, string> = {
  COMPLETED: 'border-success text-success',
  PAID: 'border-success text-success',
  PACKING: 'border-warning text-warning',
  SHIPPING: 'border-primary text-primary',
  PENDING: 'border-warning text-warning',
  CANCELLED: 'border-danger text-danger',
  EXCHANGE_REQUESTED: 'border-warning text-warning',
};

type TimeWindow = '7d' | '30d' | 'month';

const TIME_WINDOW_LABELS: Record<TimeWindow, string> = {
  '7d': '7 ngày',
  '30d': '30 ngày',
  month: 'Tháng này',
};

export function OverviewView() {
  const session = useDashboardSession();
  const [data, setData] = useState<MerchantOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [timeWindow, setTimeWindow] = useState<TimeWindow>('30d');
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);

  // Quick restock modal for Low Stock Alerts card (Stitch SCR-11)
  const [restockItem, setRestockItem] = useState<MerchantOverviewData['lowStockItems'][number] | null>(
    null,
  );
  const [restockQty, setRestockQty] = useState('10');
  const [restockNote, setRestockNote] = useState('Nhập bổ sung từ cảnh báo tồn thấp');
  const [restocking, setRestocking] = useState(false);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await merchantFetch<MerchantOverviewData>('/merchant/dashboard/overview', {
        tenantId: session.tenantId,
        accessToken: session.accessToken,
      });
      setData(res);
      session.updateShopMeta({
        name: res.tenant.name,
        planCode: res.plan.code,
        slug: res.tenant.slug,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải dữ liệu tổng quan.');
    } finally {
      setLoading(false);
    }
  }, [session.tenantId, session.accessToken]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  async function handleQuickAdvanceOrder(orderId: string, nextStatus: 'PACKING' | 'SHIPPING' | 'COMPLETED') {
    setBusyOrderId(orderId);
    setActionNotice(null);
    try {
      await merchantFetch(`/merchant/orders/${orderId}/status`, {
        tenantId: session.tenantId,
        accessToken: session.accessToken,
        actorId: session.actorId,
        method: 'PATCH',
        body: { status: nextStatus },
      });
      setActionNotice(`Đã chuyển trạng thái đơn hàng sang ${nextStatus}.`);
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật trạng thái đơn hàng.');
    } finally {
      setBusyOrderId(null);
    }
  }

  async function handleQuickRestock(event: FormEvent) {
    event.preventDefault();
    if (!restockItem) return;
    setRestocking(true);
    setActionNotice(null);
    try {
      await merchantFetch('/merchant/inventory/adjust', {
        tenantId: session.tenantId,
        accessToken: session.accessToken,
        actorId: session.actorId,
        method: 'POST',
        body: {
          variantId: restockItem.variantId,
          txType: 'RESTOCK',
          deltaQty: Math.max(1, Number(restockQty) || 1),
          note: restockNote.trim() || 'Nhập bổ sung hàng mới',
        },
      });
      setActionNotice(`Đã nhập kho +${restockQty} cho SKU ${restockItem.sku}.`);
      setRestockItem(null);
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể nhập kho nhanh.');
    } finally {
      setRestocking(false);
    }
  }

  function handleExportCsv() {
    if (!data) return;
    const rows = [
      ['Mã đơn', 'Khách hàng', 'Sản phẩm', 'Tổng tiền (VND)', 'Trạng thái', 'Ngày tạo'],
      ...data.recentOrders.map((o) => [
        o.orderCode,
        o.shippingName,
        o.itemSummary.replaceAll('"', '""'),
        String(o.totalVnd),
        o.status,
        o.createdAt,
      ]),
    ];
    const csv = '\uFEFF' + rows.map((r) => r.map((cell) => `"${cell}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `bao-cao-${data.tenant.slug}-${timeWindow}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-14 w-full" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <ErrorFallbackState
        code="DASHBOARD_LOAD_FAILED"
        title="Không thể tải số liệu tổng quan cửa hàng"
        description={
          error ??
          'Kiểm tra máy chủ NestJS (cổng 4000) và biến DATABASE_URL PostgreSQL để đồng bộ dữ liệu thật.'
        }
        action={
          <Button variant="outline" size="sm" onClick={() => void loadOverview()}>
            <RefreshCcw className="h-4 w-4" />
            <span>Thử lại</span>
          </Button>
        }
      />
    );
  }

  const quotaTone =
    data.quota.alertLevel === 'CRITICAL_100'
      ? 'danger'
      : data.quota.alertLevel === 'WARN_80'
        ? 'warning'
        : null;

  const alertCount = (data.kpi.pendingFulfillmentCount ?? 0) + data.kpi.lowStockCount;
  const initials = data.tenant.name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('') || 'MA';

  const weeklySeries =
    data.weeklySeries && data.weeklySeries.length === 4
      ? data.weeklySeries
      : [
          { label: 'Tuần 1', revenueVnd: 0, orderCount: 0 },
          { label: 'Tuần 2', revenueVnd: 0, orderCount: 0 },
          { label: 'Tuần 3', revenueVnd: 0, orderCount: 0 },
          { label: 'Tuần 4', revenueVnd: data.kpi.revenueVnd, orderCount: data.kpi.paidOrders ?? data.kpi.completedOrders },
        ];
  const maxWeekRev = Math.max(1, ...weeklySeries.map((w) => w.revenueVnd));
  const maxWeekOrders = Math.max(1, ...weeklySeries.map((w) => w.orderCount));

  const funnelBase = Math.max(
    1,
    data.funnel.views,
    data.funnel.chatStylist ?? 0,
    data.funnel.tryon,
    data.funnel.addToCart,
    data.funnel.purchases,
  );
  const funnelSteps = [
    { label: '1. Xem sản phẩm', value: data.funnel.views, barClass: 'bg-primary', textClass: 'text-foreground' },
    { label: '2. Hỏi AI Stylist', value: data.funnel.chatStylist ?? 0, barClass: 'bg-primary', textClass: 'text-foreground' },
    { label: '3. Thử AR / VTON', value: data.funnel.tryon, barClass: 'bg-accent', textClass: 'text-accent' },
    { label: '4. Thêm giỏ hàng', value: data.funnel.addToCart, barClass: 'bg-accent', textClass: 'text-foreground' },
    { label: '5. Thanh toán VietQR', value: data.funnel.purchases, barClass: 'bg-success', textClass: 'text-success' },
  ];

  const chartPoints = weeklySeries.map((bucket, idx) => {
    const xCenter = 87 + idx * 130;
    const barHeight = bucket.revenueVnd > 0 ? Math.max(16, Math.round((bucket.revenueVnd / maxWeekRev) * 118)) : 6;
    const barY = 160 - barHeight;
    const lineY =
      bucket.orderCount > 0
        ? Math.max(32, 150 - Math.round((bucket.orderCount / maxWeekOrders) * 105))
        : 152;
    return { ...bucket, xCenter, barX: xCenter - 22, barHeight, barY, lineY };
  });

  return (
    <div className="flex flex-col gap-6 sm:gap-7">
      {/* Realistic Topbar (Synced with Stitch SCR-11) */}
      <header className="flex flex-col gap-4 border-b border-border pb-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="mb-1 font-mono text-xs text-muted-foreground">
            Quản trị cửa hàng / <span className="font-medium text-foreground">Tổng quan</span>
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Tổng quan vận hành · {data.tenant.name}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {/* Time Filter Pill */}
          <div className="inline-flex items-center rounded-md border border-border bg-surface-subtle p-1">
            {(['7d', '30d', 'month'] as TimeWindow[]).map((key) => {
              const active = timeWindow === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTimeWindow(key)}
                  className={`rounded-sm px-2.5 py-1 text-xs transition-colors ${
                    active
                      ? 'border border-border bg-surface font-semibold text-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {TIME_WINDOW_LABELS[key]}
                </button>
              );
            })}
          </div>

          <Button variant="outline" size="sm" onClick={handleExportCsv}>
            <Download className="h-4 w-4" />
            <span>Xuất báo cáo CSV</span>
          </Button>

          <Link
            href="/dashboard/orders"
            aria-label={`Thông báo (${alertCount} mục cần chú ý)`}
            className="relative inline-flex h-10 w-10 items-center justify-center rounded-md border border-border bg-surface text-foreground transition-colors hover:bg-surface-subtle"
          >
            <Bell className="h-[18px] w-[18px]" />
            {alertCount > 0 ? (
              <span className="absolute -right-1 -top-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 font-mono text-[10px] tabular-nums text-primary-foreground">
                {alertCount}
              </span>
            ) : null}
          </Link>

          <div className="hidden items-center gap-2 border-l border-border pl-3 sm:flex">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-primary font-mono text-xs font-semibold text-primary-foreground">
              {initials}
            </span>
            <span className="text-[13px] font-medium text-foreground">Chủ shop</span>
          </div>
        </div>
      </header>

      {actionNotice ? (
        <div className="rounded-md border border-success/40 bg-surface-subtle px-4 py-2.5 text-sm text-success">
          {actionNotice}
        </div>
      ) : null}

      {/* Auth / Quota Guard Alert (Yellow >= 80%, Red 100%) */}
      {quotaTone ? (
        <AuthQuotaGuardBanner
          tone={quotaTone}
          title={
            quotaTone === 'danger'
              ? 'Cảnh báo: Đã chạm 100% hạn mức AI tháng này'
              : 'Cảnh báo: Mức sử dụng AI đã vượt 80% hạn mức tháng'
          }
          description={`FASHN VTON: ${data.quota.vtonUsed}/${data.quota.maxVtonMonthly} lượt (${data.quota.vtonPct}%) · LLM Tokens: ${data.quota.llmTokensUsed.toLocaleString('vi-VN')}/${data.quota.maxLlmTokens.toLocaleString('vi-VN')} (${data.quota.llmPct}%).`}
          action={
            <Link href="/dashboard/settings">
              <Button variant="outline" size="sm">
                Kiểm tra cấu hình
              </Button>
            </Link>
          }
        />
      ) : null}

      {/* 4 Flat 1px-Bordered KPI Cards (Stitch SCR-11) */}
      <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <article className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-5">
          <span className="text-[13px] text-muted-foreground">
            Doanh thu ({TIME_WINDOW_LABELS[timeWindow]})
          </span>
          <p className="font-mono text-2xl font-semibold tabular-nums text-foreground">
            {formatVnd(data.kpi.revenueVnd)}
          </p>
          <span className="font-mono text-xs tabular-nums text-success">
            {data.kpi.productCount} sản phẩm đang quản lý
          </span>
        </article>

        <article className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-5">
          <span className="text-[13px] text-muted-foreground">Đơn đã thanh toán VietQR</span>
          <p className="font-mono text-2xl font-semibold tabular-nums text-foreground">
            {data.kpi.paidOrders ?? data.kpi.completedOrders} đơn
          </p>
          <span className="font-mono text-xs tabular-nums text-muted-foreground">
            {data.kpi.pendingOrders} đơn chờ QR · {data.kpi.totalOrders} tổng đơn
          </span>
        </article>

        <article className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-5">
          <span className="text-[13px] text-muted-foreground">Tỷ lệ chuyển đổi sau AI/Try-On</span>
          <p className="font-mono text-2xl font-semibold tabular-nums text-accent">
            {data.kpi.aiTryonConversionPct}%
          </p>
          <span className="font-mono text-xs tabular-nums text-muted-foreground">
            {data.kpi.lowStockCount} SKU cảnh báo tồn thấp
          </span>
        </article>

        <article className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] text-muted-foreground">Lượt thử đồ AI VTON</span>
            <span className="font-mono text-[11px] font-medium text-accent">
              Gói {data.plan.code}
            </span>
          </div>
          <p className="font-mono text-2xl font-semibold tabular-nums text-foreground">
            {data.quota.vtonUsed} / {data.quota.maxVtonMonthly}
          </p>
          <div className="mt-1 h-2 w-full overflow-hidden rounded-full border border-border bg-surface-subtle">
            <div
              className={`h-full rounded-full ${
                data.quota.vtonPct >= 100
                  ? 'bg-danger'
                  : data.quota.vtonPct >= 80
                    ? 'bg-warning'
                    : 'bg-accent'
              }`}
              style={{ width: `${Math.max(4, data.quota.vtonPct)}%` }}
            />
          </div>
        </article>
      </section>

      {/* 2-Column Flat Minimalist Charts (7 + 5 cols matching Stitch SCR-11) */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[17px] font-semibold text-foreground">
              Doanh thu &amp; Số đơn 30 ngày gần nhất
            </h2>
            <div className="flex items-center gap-4 font-mono text-[11px] text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-primary" />
                Doanh thu
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-0.5 w-2.5 bg-accent" />
                Số đơn
              </span>
            </div>
          </div>

          <svg
            viewBox="0 0 600 190"
            className="h-48 w-full"
            role="img"
            aria-label="Biểu đồ doanh thu và số đơn 30 ngày gần nhất"
          >
            <line x1="30" y1="160" x2="580" y2="160" stroke="var(--color-border)" strokeWidth="1" />
            <line
              x1="30"
              y1="115"
              x2="580"
              y2="115"
              stroke="var(--color-border)"
              strokeWidth="1"
              strokeDasharray="4 4"
            />
            <line
              x1="30"
              y1="70"
              x2="580"
              y2="70"
              stroke="var(--color-border)"
              strokeWidth="1"
              strokeDasharray="4 4"
            />
            <line
              x1="30"
              y1="25"
              x2="580"
              y2="25"
              stroke="var(--color-border)"
              strokeWidth="1"
              strokeDasharray="4 4"
            />

            {chartPoints.map((pt, idx) => (
              <rect
                key={pt.label}
                x={pt.barX}
                y={pt.barY}
                width="44"
                height={pt.barHeight}
                rx="3"
                fill="var(--color-primary)"
                opacity={idx === 3 ? 1 : 0.85}
              />
            ))}

            <polyline
              points={chartPoints.map((pt) => `${pt.xCenter},${pt.lineY}`).join(' ')}
              fill="none"
              stroke="var(--color-accent)"
              strokeWidth="2.5"
            />

            {chartPoints.map((pt, idx) => (
              <g key={`${pt.label}-marker`}>
                <circle cx={pt.xCenter} cy={pt.lineY} r="4" fill="var(--color-accent)" />
                <text
                  x={pt.xCenter}
                  y="180"
                  textAnchor="middle"
                  fill={idx === 3 ? 'var(--color-accent)' : 'var(--color-muted-foreground)'}
                  fontSize="11"
                  fontFamily="var(--font-mono)"
                >
                  {pt.label}
                </text>
              </g>
            ))}
          </svg>
        </div>

        {/* 5-Step Real AI Conversion Funnel (Stitch SCR-11) */}
        <div className="flex flex-col gap-3.5 rounded-lg border border-border bg-surface-subtle p-6 lg:col-span-5">
          <h2 className="text-[17px] font-semibold text-foreground">Phễu chuyển đổi AI thực tế</h2>
          <div className="flex flex-col gap-3">
            {funnelSteps.map((step) => {
              const widthPct = Math.min(100, Math.round((step.value / funnelBase) * 100));
              return (
                <div key={step.label} className="flex flex-col gap-1">
                  <div className="flex justify-between text-[13px]">
                    <span className="text-foreground">{step.label}</span>
                    <span className={`font-mono font-medium tabular-nums ${step.textClass}`}>
                      {step.value.toLocaleString('vi-VN')}
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full border border-border bg-surface">
                    <div
                      className={`h-full ${step.barClass}`}
                      style={{ width: `${step.value > 0 ? Math.max(6, widthPct) : 0}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Bottom 2 Operational Blocks (8 + 4 cols matching Stitch SCR-11) */}
      <section className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Orders Ready to Fulfill */}
        <div className="overflow-hidden rounded-lg border border-border bg-surface lg:col-span-8">
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <h2 className="text-[17px] font-semibold text-foreground">Đơn hàng cần xử lý ngay</h2>
            <Link
              href="/dashboard/orders"
              className="text-[13px] font-medium text-primary hover:underline"
            >
              Xem tất cả ({data.kpi.totalOrders})
            </Link>
          </div>

          {data.recentOrders.length === 0 ? (
            <div className="p-6">
              <EmptyState
                title="Chưa có đơn hàng nào trong cửa hàng này"
                description="Các đơn hàng khách đặt qua Storefront và xác nhận VietQR sẽ xuất hiện tại đây theo thời gian thực."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-border bg-surface-subtle font-mono text-[11px] uppercase text-muted-foreground">
                    <th className="px-5 py-3 font-medium">Mã đơn</th>
                    <th className="px-4 py-3 font-medium">Khách hàng</th>
                    <th className="px-4 py-3 font-medium">Tổng tiền</th>
                    <th className="px-4 py-3 font-medium">Trạng thái</th>
                    <th className="px-5 py-3 text-right font-medium">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border text-[13px]">
                  {data.recentOrders.map((order) => (
                    <tr key={order.id} className="hover:bg-surface-subtle/50">
                      <td className="whitespace-nowrap px-5 py-3.5 font-mono font-medium tabular-nums text-primary">
                        {order.orderCode}
                      </td>
                      <td className="px-4 py-3.5 text-foreground">
                        <p>{order.shippingName}</p>
                        {order.itemSummary ? (
                          <p className="truncate text-xs text-muted-foreground max-w-[220px]">
                            {order.itemSummary}
                          </p>
                        ) : null}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 font-mono font-medium tabular-nums text-foreground">
                        {formatVnd(order.totalVnd)}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex rounded-sm border bg-surface-subtle px-2 py-0.5 font-mono text-[11px] ${
                            STATUS_BADGE_MAP[order.status] ?? 'border-border text-muted-foreground'
                          }`}
                        >
                          {order.status}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        {order.status === 'PAID' ? (
                          <button
                            type="button"
                            disabled={busyOrderId === order.id}
                            onClick={() => void handleQuickAdvanceOrder(order.id, 'PACKING')}
                            className="whitespace-nowrap rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                          >
                            Xác nhận đóng gói
                          </button>
                        ) : order.status === 'PACKING' ? (
                          <button
                            type="button"
                            disabled={busyOrderId === order.id}
                            onClick={() => void handleQuickAdvanceOrder(order.id, 'SHIPPING')}
                            className="whitespace-nowrap rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground hover:bg-surface-subtle disabled:opacity-50"
                          >
                            Giao vận
                          </button>
                        ) : (
                          <Link
                            href="/dashboard/orders"
                            className="whitespace-nowrap rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground hover:bg-surface-subtle"
                          >
                            Xem chi tiết
                          </Link>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Low Stock Alerts Card (Stitch SCR-11) */}
        <div className="flex flex-col gap-4 rounded-lg border border-border bg-surface-subtle p-5 lg:col-span-4">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h2 className="text-base font-semibold text-foreground">Cảnh báo sắp hết hàng</h2>
            <span className="rounded-sm bg-danger/10 px-2 py-0.5 font-mono text-[11px] font-medium text-danger">
              {data.kpi.lowStockCount} SKU
            </span>
          </div>

          {!data.lowStockItems || data.lowStockItems.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              Tất cả biến thể SKU hiện đang có tồn kho khả dụng ở mức an toàn.
            </p>
          ) : (
            <div className="flex flex-col gap-3">
              {data.lowStockItems.map((item) => (
                <div
                  key={item.variantId}
                  className="flex items-center justify-between gap-2 rounded-md border border-border bg-surface p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium text-foreground">
                      {item.productName} ({item.size})
                    </p>
                    <p
                      className={`font-mono text-[11px] tabular-nums ${
                        item.availableQty <= 2 ? 'text-danger' : 'text-warning'
                      }`}
                    >
                      {item.sku} · Còn {item.availableQty} sp
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setRestockItem(item);
                      setRestockQty('10');
                    }}
                    className="shrink-0 rounded-sm border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-surface-subtle"
                  >
                    Nhập kho
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Quick Restock Modal */}
      <Modal
        open={Boolean(restockItem)}
        onClose={() => setRestockItem(null)}
        title={`Nhập kho nhanh — ${restockItem?.sku ?? ''}`}
        description="Ghi nhận phiếu RESTOCK bất biến vào sổ cái inventory_transactions."
      >
        <form onSubmit={(e) => void handleQuickRestock(e)} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-foreground">
              Số lượng nhập thêm
            </label>
            <Input
              required
              type="number"
              min={1}
              value={restockQty}
              onChange={(e) => setRestockQty(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-foreground">Ghi chú nhập kho</label>
            <Input value={restockNote} onChange={(e) => setRestockNote(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setRestockItem(null)}>
              Hủy
            </Button>
            <Button type="submit" variant="primary" disabled={restocking}>
              {restocking ? 'Đang lưu...' : 'Xác nhận nhập kho'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
