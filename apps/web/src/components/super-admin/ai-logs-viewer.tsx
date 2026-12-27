'use client';

import { useEffect, useState } from 'react';
import { AlertTriangle, Loader2 } from 'lucide-react';
import {
  FALLBACK_AI_LOGS,
  FALLBACK_AUDIT_LOGS,
  fetchAiUsageLogs,
  fetchAuditLogs,
  type AiUsageLogsResponse,
  type AuditLogItem,
} from './super-admin-api';
import { SuperAdminShell } from './super-admin-shell';

type LogTab = 'ai' | 'audit';

const FEATURE_FILTERS = [
  { key: '', label: 'Tất cả tính năng' },
  { key: 'VTON', label: 'VTON AI' },
  { key: 'STYLIST', label: 'AI Stylist' },
  { key: 'EMBED', label: 'Dual Embedding' },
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
  const [tab, setTab] = useState<LogTab>('ai');
  const [featureFilter, setFeatureFilter] = useState('');
  const [aiLogs, setAiLogs] = useState<AiUsageLogsResponse>(FALLBACK_AI_LOGS);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>(FALLBACK_AUDIT_LOGS);
  const [loading, setLoading] = useState(true);
  const [isPreviewMode, setIsPreviewMode] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const [aiRes, auditRes] = await Promise.all([
          fetchAiUsageLogs({ featureType: featureFilter || undefined, limit: 50 }),
          fetchAuditLogs(50),
        ]);
        if (cancelled) return;
        setAiLogs(aiRes);
        setAuditLogs(auditRes);
        setIsPreviewMode(false);
      } catch {
        if (cancelled) return;
        const filteredFallback = featureFilter
          ? {
              ...FALLBACK_AI_LOGS,
              items: FALLBACK_AI_LOGS.items.filter((x) => x.featureType === featureFilter),
            }
          : FALLBACK_AI_LOGS;
        setAiLogs(filteredFallback);
        setAuditLogs(FALLBACK_AUDIT_LOGS);
        setIsPreviewMode(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [featureFilter]);

  return (
    <SuperAdminShell
      title="Nhật ký tài nguyên AI & Kiểm toán"
      subtitle="Theo dõi chi tiết tài nguyên tính toán tự host (tokens, thời gian chạy, giây GPU, VRAM đỉnh — 0 API thương mại) và lịch sử thao tác quản trị."
    >
      {isPreviewMode ? (
        <div
          role="status"
          className="mb-5 flex items-start gap-2.5 rounded-[8px] border border-warning/40 bg-warning/10 px-4 py-3 text-xs text-warning"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Đang hiển thị nhật ký mẫu cục bộ (chưa kết nối PostgreSQL hoặc chưa đăng nhập Super
            Admin).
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

      {/* Tabs */}
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div role="tablist" aria-label="Chọn bảng nhật ký" className="flex gap-1.5">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'ai'}
            onClick={() => setTab('ai')}
            className={`min-h-11 cursor-pointer rounded-[6px] border px-4 text-xs font-medium transition-colors ${
              tab === 'ai'
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-surface text-foreground hover:bg-surface-subtle'
            }`}
          >
            Tài nguyên AI (ai_usage_logs)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'audit'}
            onClick={() => setTab('audit')}
            className={`min-h-11 cursor-pointer rounded-[6px] border px-4 text-xs font-medium transition-colors ${
              tab === 'audit'
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-surface text-foreground hover:bg-surface-subtle'
            }`}
          >
            Kiểm toán hệ thống (audit_logs)
          </button>
        </div>

        {tab === 'ai' ? (
          <select
            aria-label="Lọc theo tính năng AI"
            value={featureFilter}
            onChange={(e) => setFeatureFilter(e.target.value)}
            className="min-h-11 rounded-[6px] border border-border bg-surface px-3.5 text-xs font-medium text-foreground focus:border-primary focus:outline-none"
          >
            {FEATURE_FILTERS.map((f) => (
              <option key={f.key} value={f.key}>
                {f.label}
              </option>
            ))}
          </select>
        ) : null}
      </div>

      {/* Table Area */}
      <div className="overflow-x-auto rounded-[8px] border border-border bg-surface">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Đang tải nhật ký...
          </div>
        ) : tab === 'ai' ? (
          aiLogs.items.length === 0 ? (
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
          )
        ) : auditLogs.length === 0 ? (
          <div className="py-16 text-center text-sm text-muted-foreground">
            Chưa có bản ghi kiểm toán hệ thống.
          </div>
        ) : (
          <table className="w-full min-w-[760px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-border bg-surface-subtle font-medium text-muted-foreground">
                <th className="px-4 py-3">Thời gian</th>
                <th className="px-4 py-3">Hành động</th>
                <th className="px-4 py-3">Cửa hàng</th>
                <th className="px-4 py-3">Vai trò thực hiện</th>
                <th className="px-4 py-3">Lý do / Ghi chú</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {auditLogs.map((row) => (
                <tr key={row.id} className="hover:bg-surface-subtle/60">
                  <td className="px-4 py-3.5 tabular-nums text-muted-foreground">
                    {formatDateTime(row.createdAt)}
                  </td>
                  <td className="px-4 py-3.5 font-mono font-medium text-foreground">
                    {row.action}
                  </td>
                  <td className="px-4 py-3.5 text-foreground">
                    {row.tenantName ?? row.tenantSlug ?? 'Toàn hệ thống'}
                  </td>
                  <td className="px-4 py-3.5 font-mono text-muted-foreground">{row.actorRole}</td>
                  <td className="px-4 py-3.5 text-muted-foreground">{row.reason ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </SuperAdminShell>
  );
}
