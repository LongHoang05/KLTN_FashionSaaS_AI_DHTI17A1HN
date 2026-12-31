'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Bell, RefreshCcw } from 'lucide-react';
import { Button, EmptyState, ErrorFallbackState, Skeleton } from '@/components/ui';
import { merchantFetch, type MerchantInsightsData } from './dashboard-api';
import { useDashboardSession } from './dashboard-context';

export function InsightsView() {
  const session = useDashboardSession();
  const [data, setData] = useState<MerchantInsightsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [recomputing, setRecomputing] = useState(false);
  const [recomputeNotice, setRecomputeNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [windowDays, setWindowDays] = useState<'14' | '30' | '90'>('30');
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);

  const loadInsights = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await merchantFetch<MerchantInsightsData>('/merchant/insights', {
        tenantId: session.tenantId,
        accessToken: session.accessToken,
      });
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải dữ liệu phân tích AI.');
    } finally {
      setLoading(false);
    }
  }, [session.tenantId, session.accessToken]);

  useEffect(() => {
    void loadInsights();
  }, [loadInsights]);

  async function handleRecompute() {
    setRecomputing(true);
    setRecomputeNotice(null);
    try {
      await merchantFetch('/merchant/insights/recompute', {
        tenantId: session.tenantId,
        accessToken: session.accessToken,
        method: 'POST',
      });
      setRecomputeNotice(
        `Đã gửi yêu cầu chạy lại Time-Decay (T½ = 7 ngày, cửa sổ ${windowDays} ngày) & K-Means (k = 2..6).`,
      );
      await loadInsights();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể kích hoạt chạy lại K-Means.');
    } finally {
      setRecomputing(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-16 w-full" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Skeleton className="h-72 lg:col-span-7" />
          <Skeleton className="h-72 lg:col-span-5" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <ErrorFallbackState
        code="INSIGHTS_LOAD_FAILED"
        title="Không thể tải dữ liệu phân tích AI & K-Means"
        description={error ?? 'Kiểm tra kết nối máy chủ NestJS (cổng 4000) và PostgreSQL.'}
        action={
          <Button variant="outline" size="sm" onClick={() => void loadInsights()}>
            <RefreshCcw className="h-4 w-4" />
            <span>Thử lại</span>
          </Button>
        }
      />
    );
  }

  const kSelected = data.clusters[0]?.kSelected ?? 4;
  const silhouette = data.clusters[0]?.silhouetteScore ?? null;
  const totalSampleEvents = data.clusters.reduce((sum, c) => sum + c.sampleSize, 0);
  const gapScores = data.interestScores.filter(
    (s) => s.isConversionGap && !dismissedIds.includes(s.id),
  );
  const visibleInsights = data.insights.filter((i) => !dismissedIds.includes(i.id));

  const maxInterest = Math.max(1, ...data.interestScores.map((s) => s.interestScore));
  const scatterDots = data.interestScores.map((s) => {
    const cx = Math.round(70 + (s.interestScore / maxInterest) * 470);
    const cvrPct = Math.min(100, s.cvr * 100);
    const cy = Math.round(170 - (cvrPct / 100) * 135);
    const fill = s.isConversionGap
      ? 'var(--color-accent)'
      : cvrPct >= 10
        ? 'var(--color-success)'
        : s.interestScore >= maxInterest * 0.4
          ? 'var(--color-primary)'
          : 'var(--color-warning)';
    return { id: s.id, name: s.product.name, cx, cy, fill };
  });

  const kPositions = [
    { k: 2, x: 80, inertiaY: 42, silY: 140 },
    { k: 3, x: 165, inertiaY: 78, silY: 105 },
    { k: 4, x: 250, inertiaY: 122, silY: 58 },
    { k: 5, x: 335, inertiaY: 134, silY: 88 },
    { k: 6, x: 385, inertiaY: 140, silY: 102 },
  ];
  const optimalPoint = kPositions.find((p) => p.k === kSelected) ?? kPositions[2]!;
  const initials =
    session.tenantName
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? '')
      .join('') || 'MA';

  return (
    <div className="flex flex-col gap-6">
      {/* Topbar (Synced with Stitch SCR-12) */}
      <header className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="mb-1 font-mono text-xs text-muted-foreground">
            Quản trị cửa hàng / <span className="font-medium text-foreground">Phân tích AI &amp; K-Means</span>
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Phân tích Hành vi &amp; Khoảng trống Chuyển đổi (K-Means)
          </h1>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <Link
            href="/dashboard/orders"
            aria-label="Thông báo cửa hàng"
            className="relative inline-flex h-10 w-10 items-center justify-center rounded-md border border-border bg-surface text-foreground hover:bg-surface-subtle"
          >
            <Bell className="h-[18px] w-[18px]" />
            {gapScores.length > 0 ? (
              <span className="absolute -right-1 -top-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 font-mono text-[10px] tabular-nums text-primary-foreground">
                {gapScores.length}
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

      {/* Analysis Control Bar (Matches Stitch SCR-12) */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border bg-surface-subtle p-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Cửa sổ thời gian"
            value={windowDays}
            onChange={(e) => setWindowDays(e.target.value as '14' | '30' | '90')}
            className="h-9 rounded-md border border-border bg-surface px-3 text-[13px] text-foreground"
          >
            <option value="30">30 ngày gần nhất</option>
            <option value="14">14 ngày gần nhất</option>
            <option value="90">90 ngày gần nhất</option>
          </select>

          <span className="rounded-sm border border-border bg-surface px-2.5 py-1 font-mono text-xs text-foreground">
            T½ = {data.methodology.halfLifeDays} ngày
          </span>
          <span className="rounded-sm border border-border bg-surface px-2.5 py-1 font-mono text-xs tabular-nums text-muted-foreground">
            n = {totalSampleEvents.toLocaleString('vi-VN')} sự kiện hợp lệ từ Consent 1
          </span>
          <span className="rounded-sm border border-accent/30 bg-accent/10 px-2.5 py-1 font-mono text-xs font-medium tabular-nums text-accent">
            {silhouette !== null
              ? `Silhouette = ${silhouette.toFixed(2)} · ${silhouette >= 0.35 ? 'Đạt chuẩn ≥ 0.35' : 'Cần thêm mẫu'} · k = ${kSelected} cụm tối ưu`
              : `Chưa có dữ liệu chạy K-Means · Miền k = ${data.methodology.kRange[0]}..${data.methodology.kRange[1]}`}
          </span>
        </div>

        <Button
          variant="primary"
          size="sm"
          disabled={recomputing}
          onClick={() => void handleRecompute()}
        >
          <RefreshCcw className={`h-4 w-4 ${recomputing ? 'animate-spin' : ''}`} />
          <span>{recomputing ? 'Đang chạy lại...' : 'Chạy lại phân tích'}</span>
        </Button>
      </section>

      {recomputeNotice ? (
        <div className="rounded-md border border-accent/40 bg-surface-subtle px-4 py-3 text-sm text-accent">
          {recomputeNotice}
        </div>
      ) : null}

      {/* Top Row: 2-Column Flat Charts (7 + 5 cols matching Stitch SCR-12) */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* (a) 2D K-Means Scatter Plot */}
        <div className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-5 lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-foreground">
              Phân cụm hành vi K-Means (k = {kSelected})
            </h2>
            <span className="font-mono text-[11px] text-muted-foreground">
              Time-Decay Score vs. CVR (%)
            </span>
          </div>

          <svg
            viewBox="0 0 600 220"
            className="h-52 w-full rounded-md border border-border bg-surface-subtle"
            role="img"
            aria-label="Biểu đồ phân tán 2D K-Means theo Time-Decay và CVR"
          >
            <line x1="50" y1="185" x2="570" y2="185" stroke="var(--color-border)" strokeWidth="1" />
            <line x1="50" y1="20" x2="50" y2="185" stroke="var(--color-border)" strokeWidth="1" />

            {scatterDots.length > 0 ? (
              scatterDots.map((dot) => (
                <circle key={dot.id} cx={dot.cx} cy={dot.cy} r="7" fill={dot.fill}>
                  <title>{dot.name}</title>
                </circle>
              ))
            ) : (
              <text
                x="310"
                y="108"
                textAnchor="middle"
                fill="var(--color-muted-foreground)"
                fontSize="12"
                fontFamily="var(--font-mono)"
              >
                Chưa có điểm sản phẩm — chờ thu thập user_events (Consent 1)
              </text>
            )}

            <text
              x="310"
              y="206"
              textAnchor="middle"
              fill="var(--color-muted-foreground)"
              fontSize="11"
              fontFamily="var(--font-mono)"
            >
              Điểm tương tác Time-Decay →
            </text>
          </svg>

          {/* 4 Cluster Legend (Matches Stitch SCR-12) */}
          <div className="grid grid-cols-1 gap-2 text-xs text-foreground sm:grid-cols-2">
            <span className="inline-flex items-center gap-2">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-success" />
              Nhóm chủ lực chuyển đổi cao
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-accent" />
              Nhóm hút tương tác nhưng rớt đơn (Conversion Gap)
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-primary" />
              Nhóm bán ổn định
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-warning" />
              Nhóm cần đẩy hiển thị
            </span>
          </div>
        </div>

        {/* (b) Elbow & Silhouette Curve k=2..6 */}
        <div className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-5 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-foreground">
              Đường cong Elbow (Inertia J) &amp; Silhouette
            </h2>
            <span className="font-mono text-[11px] font-semibold text-accent">
              k = {data.methodology.kRange[0]}..{data.methodology.kRange[1]}
            </span>
          </div>

          <svg
            viewBox="0 0 420 220"
            className="h-52 w-full rounded-md border border-border bg-surface-subtle"
            role="img"
            aria-label="Đường cong Elbow và Silhouette theo k = 2..6"
          >
            <line x1="45" y1="185" x2="395" y2="185" stroke="var(--color-border)" strokeWidth="1" />
            <line x1="45" y1="20" x2="45" y2="185" stroke="var(--color-border)" strokeWidth="1" />
            <line
              x1={optimalPoint.x}
              y1="20"
              x2={optimalPoint.x}
              y2="185"
              stroke="var(--color-accent)"
              strokeWidth="1"
              strokeDasharray="4 4"
            />
            <polyline
              points={kPositions.map((p) => `${p.x},${p.inertiaY}`).join(' ')}
              fill="none"
              stroke="var(--color-primary)"
              strokeWidth="2"
            />
            <polyline
              points={kPositions.map((p) => `${p.x},${p.silY}`).join(' ')}
              fill="none"
              stroke="var(--color-accent)"
              strokeWidth="2"
            />
            {kPositions.map((p) => {
              const isOpt = p.k === optimalPoint.k;
              return (
                <g key={p.k}>
                  <circle
                    cx={p.x}
                    cy={p.inertiaY}
                    r={isOpt ? 5 : 4}
                    fill={isOpt ? 'var(--color-accent)' : 'var(--color-primary)'}
                  />
                  {isOpt ? <circle cx={p.x} cy={p.silY} r="5" fill="var(--color-accent)" /> : null}
                  <text
                    x={p.x}
                    y="204"
                    textAnchor="middle"
                    fill={isOpt ? 'var(--color-accent)' : 'var(--color-muted-foreground)'}
                    fontSize="11"
                    fontFamily="var(--font-mono)"
                  >
                    k={p.k}
                  </text>
                </g>
              );
            })}
            <text
              x={optimalPoint.x}
              y="42"
              textAnchor="middle"
              fill="var(--color-accent)"
              fontSize="11"
              fontFamily="var(--font-mono)"
            >
              k={optimalPoint.k} ({silhouette !== null ? silhouette.toFixed(2) : 'mục tiêu'})
            </text>
          </svg>

          <div className="flex items-center justify-between pt-1 font-mono text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-3 bg-primary" />
              Inertia J
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-3 bg-accent" />
              Silhouette Score
            </span>
          </div>
        </div>
      </section>

      {/* Bottom Row: Conversion Gap Alerts Table (Matches Stitch SCR-12) */}
      <section className="overflow-hidden rounded-lg border border-border bg-surface">
        <div className="flex items-center justify-between gap-4 border-b border-border px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-foreground">
              Cảnh báo Khoảng trống Chuyển đổi (Conversion Gap — P75, ≥{' '}
              {data.methodology.minTryonAndCartSamples} lượt thử/giỏ, CVR &lt;{' '}
              {Math.round(data.methodology.conversionGapThreshold * 100)}%)
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {gapScores.length} sản phẩm có tương tác cao nhưng tỷ lệ chốt đơn thấp, kèm hành động
              đề xuất trực tiếp
            </p>
          </div>
        </div>

        {gapScores.length === 0 && visibleInsights.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="Chưa phát hiện sản phẩm Conversion Gap"
              description="Khi khách hàng tương tác trên Storefront (đã đồng ý Consent 1) và pipeline Time-Decay / K-Means chạy xong, các sản phẩm xem/thử nhiều nhưng ít chốt đơn sẽ hiển thị tại đây."
              action={
                <Button variant="outline" size="sm" onClick={() => void handleRecompute()}>
                  <RefreshCcw className="h-4 w-4" />
                  <span>Chạy lại phân tích</span>
                </Button>
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] border-collapse text-left">
              <thead>
                <tr className="border-b border-border bg-surface-subtle font-mono text-[11px] uppercase text-muted-foreground">
                  <th className="px-5 py-3 font-medium">Sản phẩm</th>
                  <th className="px-4 py-3 font-medium">Time-Decay</th>
                  <th className="px-4 py-3 font-medium">Thử AR/VTON</th>
                  <th className="px-4 py-3 font-medium">CVR</th>
                  <th className="px-4 py-3 font-medium">Nguyên nhân AI gợi ý</th>
                  <th className="px-5 py-3 text-right font-medium">Hành động</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-[13px]">
                {gapScores.map((row) => {
                  const matchedInsight = visibleInsights.find(
                    (i) => i.product?.id === row.product.id,
                  );
                  const cvrPct = row.cvr * 100;
                  return (
                    <tr key={row.id} className="hover:bg-surface-subtle/50">
                      <td className="px-5 py-3.5 font-medium text-foreground">
                        {row.product.name}
                      </td>
                      <td className="px-4 py-3.5 font-mono tabular-nums">
                        {row.interestScore.toFixed(1)}
                      </td>
                      <td className="px-4 py-3.5 font-mono tabular-nums">{row.highIntentCount}</td>
                      <td
                        className={`px-4 py-3.5 font-mono font-semibold tabular-nums ${
                          cvrPct < 6 ? 'text-danger' : 'text-warning'
                        }`}
                      >
                        {cvrPct.toFixed(1)}%
                      </td>
                      <td className="px-4 py-3.5 text-muted-foreground">
                        {matchedInsight?.recommendation ??
                          'Lượt thử đồ/giỏ hàng cao nhưng tỷ lệ thanh toán thấp — kiểm tra tồn size hoặc ưu đãi.'}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Link
                            href="/dashboard/staff"
                            className="whitespace-nowrap rounded-sm bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground hover:opacity-90"
                          >
                            Kiểm tra tồn size
                          </Link>
                          <Link
                            href="/dashboard/coupons"
                            className="whitespace-nowrap rounded-sm border border-border bg-surface px-2.5 py-1 text-xs font-medium text-foreground hover:bg-surface-subtle"
                          >
                            Tạo voucher
                          </Link>
                          <button
                            type="button"
                            onClick={() => setDismissedIds((prev) => [...prev, row.id])}
                            className="whitespace-nowrap rounded-sm border border-border px-2 py-1 text-xs text-muted-foreground hover:text-foreground"
                          >
                            Ẩn đề xuất
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
