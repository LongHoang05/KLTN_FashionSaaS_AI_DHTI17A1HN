'use client';

import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Download, Loader2, RefreshCw } from 'lucide-react';
import { downloadCsvFile } from './csv-export';
import {
  FALLBACK_AI_LOGS,
  fetchAiUsageLogs,
  type AiUsageLogsResponse,
} from './super-admin-api';
import { SuperAdminShell } from './super-admin-shell';

const FEATURE_FILTERS = [
  { key: '', label: 'Tất cả tính năng AI' },
  { key: 'VTON', label: 'VTON AI (FASHN v1.5)' },
  { key: 'STYLIST', label: 'AI Stylist (Ollama Qwen2.5)' },
  { key: 'EMBED', label: 'Dual Embedding (FashionCLIP / VN)' },
] as const;

function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      day: '2-digit',
      month: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function SuperAdminAiLogsViewer() {
  const [featureFilter, setFeatureFilter] = useState('');
  const [aiLogs, setAiLogs] = useState<AiUsageLogsResponse>(FALLBACK_AI_LOGS);
  const [loading, setLoading] = useState(true);
  const [isPreviewMode, setIsPreviewMode] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const aiRes = await fetchAiUsageLogs({
        featureType: featureFilter || undefined,
        limit: 50,
      });
      setAiLogs(aiRes);
      setIsPreviewMode(false);
    } catch {
      const filteredFallbackAi = featureFilter
        ? {
            ...FALLBACK_AI_LOGS,
            items: FALLBACK_AI_LOGS.items.filter((x) => x.featureType === featureFilter),
          }
        : FALLBACK_AI_LOGS;
      setAiLogs(filteredFallbackAi);
      setIsPreviewMode(true);
    } finally {
      setLoading(false);
    }
  }, [featureFilter]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  function handleExportCsv() {
    const stamp = new Date().toISOString().slice(0, 10);
    downloadCsvFile(
      `ai_usage_logs_${stamp}.csv`,
      [
        'Thoi gian',
        'Cua hang',
        'Slug',
        'Tinh nang',
        'Model tu host',
        'Tokens prompt',
        'Tokens generated',
        'Compute (ms)',
        'GPU (s)',
        'VRAM dinh (MB)',
        'Cache hit',
        'Tru quota',
        'Trang thai',
        'Ma loi',
      ],
      aiLogs.items.map((r) => [
        r.createdAt,
        r.tenantName,
        r.tenantSlug,
        r.featureType,
        r.modelName,
        r.tokensPrompt,
        r.tokensGenerated,
        r.computeMs,
        r.gpuSeconds,
        r.vramPeakMb,
        r.isCacheHit ? 'YES' : 'NO',
        r.quotaCharged ? 'YES' : 'NO',
        r.status,
        r.errorCode ?? '',
      ]),
    );
  }

  return (
    <SuperAdminShell
      title="Nhật ký tài nguyên AI (ai_usage_logs)"
      subtitle="Đo lường chi tiết tài nguyên tính toán 100% mã nguồn mở tự host (tokens LLM, thời gian xử lý, giây GPU, VRAM đỉnh — 0 API thương mại)."
      action={
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadData()}
            disabled={loading}
            className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-[6px] border border-border bg-surface px-3.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-subtle disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            Làm mới
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={loading || aiLogs.items.length === 0}
            className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-[6px] bg-primary px-4 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-92 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Xuất CSV ({aiLogs.items.length})
          </button>
        </div>
      }
    >
      {isPreviewMode ? (
        <div
          role="status"
          className="mb-5 flex items-start gap-2.5 rounded-[8px] border border-warning/40 bg-warning/10 px-4 py-3 text-xs text-warning"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Đang hiển thị nhật ký mẫu cục bộ (chưa đăng nhập quyền Super Admin hoặc chưa kết nối
            CSDL).
          </span>
        </div>
      ) : null}

      {/* Summary Strip */}
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-[8px] border border-border bg-surface p-4">
          <p className="text-xs text-muted-foreground">Tổng lượt gọi AI</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-foreground">
            {aiLogs.summary.totalCalls.toLocaleString('vi-VN')}
          </p>
        </div>
        <div className="rounded-[8px] border border-border bg-surface p-4">
          <p className="text-xs text-muted-foreground">Tokens sinh bởi LLM</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-foreground">
            {aiLogs.summary.totalTokensGenerated.toLocaleString('vi-VN')}
          </p>
        </div>
        <div className="rounded-[8px] border border-border bg-surface p-4">
          <p className="text-xs text-muted-foreground">Tổng thời gian GPU</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-foreground">
            {aiLogs.summary.totalGpuSeconds.toFixed(2)}s
          </p>
        </div>
        <div className="rounded-[8px] border border-border bg-surface p-4">
          <p className="text-xs text-muted-foreground">VRAM đỉnh</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-foreground">
            {aiLogs.summary.maxVramPeakMb.toLocaleString('vi-VN')} MB
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Lọc theo tính năng AI">
          {FEATURE_FILTERS.map((f) => (
            <button
              key={f.key || 'ALL'}
              type="button"
              role="tab"
              aria-selected={featureFilter === f.key}
              onClick={() => setFeatureFilter(f.key)}
              className={`min-h-11 cursor-pointer rounded-[6px] border px-3.5 text-xs font-medium transition-colors ${
                featureFilter === f.key
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-surface text-foreground hover:bg-surface-subtle'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-[8px] border border-border bg-surface">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Đang tải nhật ký tài nguyên AI...
          </div>
        ) : aiLogs.items.length === 0 ? (
          <div className="py-16 text-center text-sm text-muted-foreground">
            Chưa có bản ghi tài nguyên AI nào cho bộ lọc này.
          </div>
        ) : (
          <table className="w-full min-w-[920px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-border bg-surface-subtle font-medium text-muted-foreground">
                <th className="px-4 py-3">Thời gian</th>
                <th className="px-4 py-3">Cửa hàng</th>
                <th className="px-4 py-3">Tính năng</th>
                <th className="px-4 py-3">Model tự host</th>
                <th className="px-4 py-3 text-right">Tokens</th>
                <th className="px-4 py-3 text-right">Compute (ms)</th>
                <th className="px-4 py-3 text-right">GPU (s)</th>
                <th className="px-4 py-3 text-right">VRAM (MB)</th>
                <th className="px-4 py-3">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {aiLogs.items.map((row) => (
                <tr key={row.id} className="hover:bg-surface-subtle/60">
                  <td className="px-4 py-3.5 tabular-nums text-muted-foreground">
                    {formatDateTime(row.createdAt)}
                  </td>
                  <td className="px-4 py-3.5 font-medium text-foreground">{row.tenantName}</td>
                  <td className="px-4 py-3.5 font-mono text-foreground">{row.featureType}</td>
                  <td className="px-4 py-3.5 font-mono text-muted-foreground">{row.modelName}</td>
                  <td className="px-4 py-3.5 text-right tabular-nums text-foreground">
                    {row.tokensGenerated.toLocaleString('vi-VN')}
                  </td>
                  <td className="px-4 py-3.5 text-right tabular-nums text-foreground">
                    {row.computeMs.toLocaleString('vi-VN')}
                  </td>
                  <td className="px-4 py-3.5 text-right tabular-nums text-foreground">
                    {row.gpuSeconds.toFixed(2)}
                  </td>
                  <td className="px-4 py-3.5 text-right tabular-nums text-foreground">
                    {row.vramPeakMb.toLocaleString('vi-VN')}
                  </td>
                  <td className="px-4 py-3.5">
                    <span
                      className={`inline-flex rounded-[4px] px-2 py-0.5 text-[11px] font-medium ${
                        row.status === 'CACHE_HIT'
                          ? 'bg-accent/10 text-accent'
                          : row.status === 'SUCCESS'
                            ? 'bg-success/10 text-success'
                            : 'bg-danger/10 text-danger'
                      }`}
                    >
                      {row.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </SuperAdminShell>
  );
}
