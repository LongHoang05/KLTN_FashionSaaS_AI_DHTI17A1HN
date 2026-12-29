'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { RefreshCcw } from 'lucide-react';
import { Button, EmptyState, ErrorFallbackState, Skeleton } from '@/components/ui';
import { merchantFetch, type MerchantInsightsData } from './dashboard-api';
import { useDashboardSession } from './dashboard-context';

const FALLBACK_CLUSTERS = [
  {
    id: 'c1',
    clusterIndex: 1,
    labelDynamic: 'Bán chạy ổn định',
    sampleSize: 14,
    silhouetteScore: 0.48,
    metric: 'CR TB: 6,8%',
    tone: 'bg-success',
    highlight: false,
  },
  {
    id: 'c2',
    clusterIndex: 2,
    labelDynamic: 'Xem nhiều – Ít mua (Conversion Gap)',
    sampleSize: 6,
    silhouetteScore: 0.48,
    metric: 'CR TB: 1,4%',
    tone: 'bg-accent',
    highlight: true,
  },
  {
    id: 'c3',
    clusterIndex: 3,
    labelDynamic: 'Tiềm năng phối đồ',
    sampleSize: 11,
    silhouetteScore: 0.48,
    metric: 'Mua kèm: 24%',
    tone: 'bg-primary',
    highlight: false,
  },
  {
    id: 'c4',
    clusterIndex: 4,
    labelDynamic: 'Cần đẩy tồn kho',
    sampleSize: 5,
    silhouetteScore: 0.48,
    metric: 'Tồn > 45 ngày',
    tone: 'bg-warning',
    highlight: false,
  },
];

export function InsightsView() {
  const session = useDashboardSession();
  const [data, setData] = useState<MerchantInsightsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [recomputing, setRecomputing] = useState(false);
  const [recomputeNotice, setRecomputeNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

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
        'Đã gửi yêu cầu chạy lại Time-Decay (T½=7d) & K-Means (k=2..6) cho cửa hàng hiện tại.',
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
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
        <Skeleton className="h-56 w-full" />
      </div>
    );
  }

  if (error) {
    return (
      <ErrorFallbackState
        code="INSIGHTS_UNAVAILABLE"
        title="Không thể tải dữ liệu phân tích K-Means"
        description={error}
        action={
          <Button variant="outline" size="sm" onClick={() => void loadInsights()}>
            <RefreshCcw className="h-4 w-4" />
            <span>Thử lại</span>
          </Button>
        }
      />
    );
  }

  const hasLiveClusters = (data?.clusters.length ?? 0) > 0;
  const displayClusters = hasLiveClusters
    ? data!.clusters.map((c) => ({
        id: c.id,
        clusterIndex: c.clusterIndex + 1,
        labelDynamic: c.labelDynamic,
        sampleSize: c.sampleSize,
        silhouetteScore: c.silhouetteScore,
        metric: `Silhouette: ${c.silhouetteScore.toFixed(2)}`,
        tone: c.labelDynamic.toLowerCase().includes('gap') ? 'bg-accent' : 'bg-primary',
        highlight: c.labelDynamic.toLowerCase().includes('gap'),
      }))
    : FALLBACK_CLUSTERS;

  const kValue = hasLiveClusters ? data!.clusters[0]?.kSelected ?? displayClusters.length : 4;
  const gapRows = (data?.interestScores ?? []).filter((s) => s.isConversionGap);

  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      <header className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Phân tích AI &amp; Phân cụm K-Means (k={kValue})
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Time-Decay T½ = {data?.methodology.halfLifeDays ?? 7} ngày · Quét k = 2..6 (Silhouette) ·
            Phát hiện sản phẩm Conversion Gap (P75, TryOn+Cart ≥ 10, CVR &lt; 10%)
          </p>
        </div>

        <Button variant="primary" disabled={recomputing} onClick={() => void handleRecompute()}>
          <RefreshCcw className={`h-4 w-4 ${recomputing ? 'animate-spin' : ''}`} />
          <span>{recomputing ? 'Đang tính lại...' : 'Chạy lại K-Means'}</span>
        </Button>
      </header>

      {recomputeNotice ? (
        <div className="rounded-md border border-accent/40 bg-surface-subtle px-4 py-3 text-sm text-foreground">
          {recomputeNotice}
        </div>
      ) : null}

      {!hasLiveClusters ? (
        <div className="rounded-md border border-border bg-surface-subtle px-4 py-3 font-mono text-xs text-muted-foreground">
          Chưa có phiên chạy K-Means nào trong DB cho tenant này — đang hiển thị khung phân cụm tham
          chiếu (cỡ mẫu mô phỏng n = 36 SKU). Khi worker `apps/ai/analytics_cpu` ghi vào
          `style_clusters`, bảng sẽ tự động hiển thị số liệu thật.
        </div>
      ) : null}

      {/* Cluster Summary Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4 sm:gap-6">
        {displayClusters.map((cluster) => (
          <article
            key={cluster.id}
            className={`flex flex-col gap-2 rounded-lg p-5 ${
              cluster.highlight
                ? 'border-2 border-accent bg-surface-subtle'
                : 'border border-border bg-surface'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className={`h-2.5 w-2.5 rounded-full ${cluster.tone}`} />
              <span className="font-mono text-xs text-muted-foreground tabular-nums">
                Cụm {cluster.clusterIndex} · n = {cluster.sampleSize}
              </span>
            </div>
            <h2 className="text-sm font-semibold text-foreground">{cluster.labelDynamic}</h2>
            <p className="font-mono text-xs tabular-nums text-muted-foreground">{cluster.metric}</p>
          </article>
        ))}
      </section>

      {/* Scatter Plot */}
      <section className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-foreground">
            Biểu đồ phân tán K-Means: Mức độ quan tâm vs. Tỷ lệ chuyển đổi
          </h2>
          <div className="flex flex-wrap items-center gap-4 font-mono text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-accent" />
              Conversion Gap
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-success" />
              Bán chạy
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-primary" />
              Phối đồ
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-warning" />
              Cần đẩy tồn
            </span>
          </div>
        </div>

        <svg
          viewBox="0 0 860 220"
          className="h-56 w-full rounded-md border border-border bg-surface-subtle"
          role="img"
          aria-label="Biểu đồ phân tán K-Means 4 cụm"
        >
          <line x1="60" y1="188" x2="820" y2="188" stroke="var(--color-border)" strokeWidth="1" />
          <line x1="60" y1="20" x2="60" y2="188" stroke="var(--color-border)" strokeWidth="1" />
          <circle cx="640" cy="152" r="9" fill="var(--color-accent)" />
          <circle cx="695" cy="144" r="7" fill="var(--color-accent)" />
          <circle cx="745" cy="160" r="8" fill="var(--color-accent)" />
          <circle cx="515" cy="54" r="8" fill="var(--color-success)" />
          <circle cx="575" cy="44" r="7" fill="var(--color-success)" />
          <circle cx="470" cy="68" r="6" fill="var(--color-success)" />
          <circle cx="315" cy="96" r="7" fill="var(--color-primary)" />
          <circle cx="355" cy="110" r="6" fill="var(--color-primary)" />
          <circle cx="145" cy="162" r="6" fill="var(--color-warning)" />
          <circle cx="185" cy="154" r="6" fill="var(--color-warning)" />
          <text
            x="440"
            y="210"
            textAnchor="middle"
            fill="var(--color-muted-foreground)"
            fontSize="11"
            fontFamily="var(--font-mono)"
          >
            Điểm quan tâm suy giảm theo thời gian S(p, t) (30 ngày) →
          </text>
        </svg>
      </section>

      {/* Conversion Gap Priority Table */}
      <section className="overflow-hidden rounded-lg border border-border bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-4">
          <h2 className="text-lg font-semibold text-foreground">Ưu tiên xử lý Conversion Gap</h2>
          <span className="font-mono text-xs text-accent">Đề xuất hành động tự động</span>
        </div>

        {gapRows.length === 0 && (data?.insights.length ?? 0) === 0 ? (
          <div className="p-6">
            <EmptyState
              title="Chưa phát hiện sản phẩm Conversion Gap mới"
              description="Khi cửa hàng tích lũy đủ >= 10 lượt thử đồ/thêm giỏ nhưng tỷ lệ mua < 10%, AI sẽ tự động liệt kê và gợi ý hành động cải thiện tại đây."
              action={
                <Link href="/dashboard/products">
                  <Button variant="outline" size="sm">
                    Kiểm tra chất lượng ảnh sản phẩm
                  </Button>
                </Link>
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left">
              <thead>
                <tr className="border-b border-border bg-surface-subtle font-mono text-xs uppercase text-muted-foreground">
                  <th className="px-5 py-3 font-medium">Sản phẩm / Nhận định</th>
                  <th className="px-5 py-3 font-medium">Quan tâm / Cỡ mẫu</th>
                  <th className="px-5 py-3 font-medium">CVR</th>
                  <th className="px-5 py-3 font-medium">Đề xuất hành động</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-sm">
                {gapRows.map((row) => (
                  <tr key={row.id}>
                    <td className="px-5 py-3.5 font-medium text-foreground">{row.product.name}</td>
                    <td className="px-5 py-3.5 font-mono text-xs tabular-nums text-muted-foreground">
                      S={row.interestScore.toFixed(1)} · n={row.highIntentCount}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs font-semibold tabular-nums text-danger">
                      {(row.cvr * 100).toFixed(1)}%
                    </td>
                    <td className="px-5 py-3.5 text-foreground">
                      Kiểm tra lại ảnh try-on, bảng size và cân nhắc gắn mã ưu đãi công khai cho AI Stylist.
                    </td>
                  </tr>
                ))}
                {(data?.insights ?? []).map((item) => (
                  <tr key={item.id}>
                    <td className="px-5 py-3.5 font-medium text-foreground">
                      {item.product?.name ?? item.title}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs tabular-nums text-muted-foreground">
                      n = {item.sampleSize}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-accent">{item.insightType}</td>
                    <td className="px-5 py-3.5 text-foreground">{item.recommendation}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
