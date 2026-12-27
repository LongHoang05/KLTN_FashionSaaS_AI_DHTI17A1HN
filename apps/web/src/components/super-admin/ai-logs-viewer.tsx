'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Loader2,
  ShieldAlert,
  X,
  XCircle,
} from 'lucide-react';
import {
  FALLBACK_AI_LOGS,
  FALLBACK_AUDIT_LOGS,
  FALLBACK_VTON_JOBS,
  SuperAdminApiError,
  cancelVtonJobAdmin,
  fetchAiUsageLogs,
  fetchAuditLogs,
  fetchVtonJobs,
  type AiUsageLogsResponse,
  type AuditLogItem,
  type VtonJobMonitorItem,
} from './super-admin-api';
import { SuperAdminShell } from './super-admin-shell';

type LogTab = 'ai' | 'audit' | 'vton';

const FEATURE_FILTERS = [
  { key: '', label: 'Tất cả tính năng' },
  { key: 'VTON', label: 'VTON AI' },
  { key: 'STYLIST', label: 'AI Stylist' },
  { key: 'EMBED', label: 'Dual Embedding' },
] as const;

const VTON_STATUS_FILTERS = [
  { key: '', label: 'Tất cả trạng thái' },
  { key: 'VALIDATING', label: 'VALIDATING' },
  { key: 'QUEUED', label: 'QUEUED' },
  { key: 'PROCESSING', label: 'PROCESSING' },
  { key: 'COMPLETED', label: 'COMPLETED' },
  { key: 'CACHE_HIT', label: 'CACHE_HIT' },
  { key: 'FAILED', label: 'FAILED' },
  { key: 'TIMEOUT', label: 'TIMEOUT' },
  { key: 'CANCELLED', label: 'CANCELLED' },
  { key: 'REJECTED', label: 'REJECTED' },
] as const;

const CANCELLABLE_VTON_STATUSES = new Set(['VALIDATING', 'QUEUED', 'PROCESSING']);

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

function escapeCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function downloadCsv(filename: string, headers: string[], rows: unknown[][]): void {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function vtonStatusBadgeClass(status: string): string {
  if (status === 'COMPLETED') return 'bg-success/10 text-success';
  if (status === 'CACHE_HIT') return 'bg-accent/10 text-accent';
  if (status === 'QUEUED' || status === 'PROCESSING' || status === 'VALIDATING') {
    return 'bg-warning/15 text-warning';
  }
  return 'bg-danger/10 text-danger';
}

export function SuperAdminAiLogsViewer() {
  const [tab, setTab] = useState<LogTab>('ai');
  const [featureFilter, setFeatureFilter] = useState('');
  const [vtonStatusFilter, setVtonStatusFilter] = useState('');

  const [aiLogs, setAiLogs] = useState<AiUsageLogsResponse>(FALLBACK_AI_LOGS);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>(FALLBACK_AUDIT_LOGS);
  const [vtonJobs, setVtonJobs] = useState<VtonJobMonitorItem[]>(FALLBACK_VTON_JOBS);
  const [loading, setLoading] = useState(true);
  const [isPreviewMode, setIsPreviewMode] = useState(false);

  const [cancelTarget, setCancelTarget] = useState<VtonJobMonitorItem | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [aiRes, auditRes, vtonRes] = await Promise.all([
        fetchAiUsageLogs({ featureType: featureFilter || undefined, limit: 50 }),
        fetchAuditLogs(50),
        fetchVtonJobs(vtonStatusFilter || undefined, 50),
      ]);
      setAiLogs(aiRes);
      setAuditLogs(auditRes);
      setVtonJobs(vtonRes);
      setIsPreviewMode(false);
    } catch {
      const filteredFallbackAi = featureFilter
        ? {
            ...FALLBACK_AI_LOGS,
            items: FALLBACK_AI_LOGS.items.filter((x) => x.featureType === featureFilter),
          }
        : FALLBACK_AI_LOGS;
      const filteredFallbackVton = vtonStatusFilter
        ? FALLBACK_VTON_JOBS.filter((j) => j.status === vtonStatusFilter)
        : FALLBACK_VTON_JOBS;
      setAiLogs(filteredFallbackAi);
      setAuditLogs(FALLBACK_AUDIT_LOGS);
      setVtonJobs(filteredFallbackVton);
      setIsPreviewMode(true);
    } finally {
      setLoading(false);
    }
  }, [featureFilter, vtonStatusFilter]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  function handleExportCsv() {
    const stamp = new Date().toISOString().slice(0, 10);
    if (tab === 'ai') {
      downloadCsv(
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
      return;
    }

    if (tab === 'audit') {
      downloadCsv(
        `audit_logs_${stamp}.csv`,
        [
          'Thoi gian',
          'Hanh dong',
          'Cua hang',
          'Slug',
          'Vai tro',
          'Nguoi thuc hien',
          'Doi tuong',
          'Ly do',
        ],
        auditLogs.map((r) => [
          r.createdAt,
          r.action,
          r.tenantName ?? 'Toàn hệ thống',
          r.tenantSlug ?? '',
          r.actorRole,
          r.actorEmail ?? '',
          r.entityType,
          r.reason ?? '',
        ]),
      );
      return;
    }

    downloadCsv(
      `vton_jobs_${stamp}.csv`,
      [
        'Job ID',
        'Thoi gian tao',
        'Cua hang',
        'Slug',
        'Trang thai',
        'Cache hit',
        'Da giu quota',
        'Da hoan quota',
        'Compute (ms)',
        'VRAM dinh (MB)',
        'Ly do loi',
      ],
      vtonJobs.map((j) => [
        j.id,
        j.createdAt,
        j.tenantName,
        j.tenantSlug,
        j.status,
        j.isCacheHit ? 'YES' : 'NO',
        j.quotaReserved ? 'YES' : 'NO',
        j.quotaRefunded ? 'YES' : 'NO',
        j.computeMs,
        j.vramPeakMb,
        j.errorReason ?? '',
      ]),
    );
  }

  async function handleConfirmCancelVton(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!cancelTarget) return;
    const cleanReason = cancelReason.trim();
    if (cleanReason.length < 5) {
      setFeedback({ kind: 'err', text: 'Vui lòng nhập lý do hủy tác vụ tối thiểu 5 ký tự.' });
      return;
    }

    setSubmitting(true);
    setFeedback(null);

    try {
      if (isPreviewMode) {
        setVtonJobs((prev) =>
          prev.map((j) =>
            j.id === cancelTarget.id
              ? {
                  ...j,
                  status: 'CANCELLED',
                  quotaRefunded: j.quotaReserved ? true : j.quotaRefunded,
                  errorReason: cleanReason,
                  updatedAt: new Date().toISOString(),
                }
              : j,
          ),
        );
        setFeedback({
          kind: 'ok',
          text: `Đã hủy job VTON ${cancelTarget.id.slice(0, 8)} và hoàn lại 1 lượt quota cho ${cancelTarget.tenantName} (xem trước).`,
        });
      } else {
        const res = await cancelVtonJobAdmin(cancelTarget.id, { reason: cleanReason });
        await loadData();
        setFeedback({
          kind: 'ok',
          text: res.quotaRefunded
            ? `Đã hủy tác vụ VTON của ${cancelTarget.tenantName} và hoàn lại 1 lượt quota thành công.`
            : `Đã hủy tác vụ VTON của ${cancelTarget.tenantName} thành công.`,
        });
      }
      setCancelTarget(null);
      setCancelReason('');
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof SuperAdminApiError ? err.message : 'Không thể hủy tác vụ VTON.',
      });
    } finally {
      setSubmitting(false);
    }
  }

  const activeQueueCount = vtonJobs.filter((j) => CANCELLABLE_VTON_STATUSES.has(j.status)).length;
  const currentRowCount =
    tab === 'ai' ? aiLogs.items.length : tab === 'audit' ? auditLogs.length : vtonJobs.length;

  return (
    <SuperAdminShell
      title="Nhật ký tài nguyên AI, VTON & Kiểm toán"
      subtitle="Theo dõi tài nguyên tính toán tự host (0 API thương mại), giám sát hàng đợi GPU VTON, hoàn quota khi kẹt tác vụ và xuất CSV phục vụ báo cáo."
      action={
        <button
          type="button"
          onClick={handleExportCsv}
          disabled={loading || currentRowCount === 0}
          className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-[6px] border border-border bg-surface px-4 text-sm font-medium text-foreground transition-colors hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          Xuất CSV ({currentRowCount})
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
            Đang hiển thị nhật ký mẫu cục bộ (chưa kết nối PostgreSQL hoặc chưa đăng nhập Super
            Admin).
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

      {/* Tabs + Filter */}
      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div role="tablist" aria-label="Chọn bảng nhật ký" className="flex flex-wrap gap-1.5">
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
            aria-selected={tab === 'vton'}
            onClick={() => setTab('vton')}
            className={`min-h-11 cursor-pointer rounded-[6px] border px-4 text-xs font-medium transition-colors ${
              tab === 'vton'
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-surface text-foreground hover:bg-surface-subtle'
            }`}
          >
            Hàng đợi GPU VTON ({activeQueueCount > 0 ? `${activeQueueCount} đang chạy` : vtonJobs.length})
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
        ) : tab === 'vton' ? (
          <select
            aria-label="Lọc trạng thái tác vụ VTON"
            value={vtonStatusFilter}
            onChange={(e) => setVtonStatusFilter(e.target.value)}
            className="min-h-11 rounded-[6px] border border-border bg-surface px-3.5 text-xs font-medium text-foreground focus:border-primary focus:outline-none"
          >
            {VTON_STATUS_FILTERS.map((f) => (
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
        ) : tab === 'vton' ? (
          vtonJobs.length === 0 ? (
            <div className="py-16 text-center text-sm text-muted-foreground">
              Chưa có tác vụ thử đồ VTON nào phù hợp bộ lọc này.
            </div>
          ) : (
            <table className="w-full min-w-[920px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-surface-subtle font-medium text-muted-foreground">
                  <th className="px-4 py-3">Thời gian</th>
                  <th className="px-4 py-3">Cửa hàng</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-4 py-3">Quota</th>
                  <th className="px-4 py-3 text-right">Compute (ms)</th>
                  <th className="px-4 py-3 text-right">VRAM (MB)</th>
                  <th className="px-4 py-3">Ghi chú / Lỗi</th>
                  <th className="px-4 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {vtonJobs.map((job) => {
                  const canCancel = CANCELLABLE_VTON_STATUSES.has(job.status);
                  return (
                    <tr key={job.id} className="hover:bg-surface-subtle/60">
                      <td className="px-4 py-3.5 tabular-nums text-muted-foreground">
                        <p>{formatDateTime(job.createdAt)}</p>
                        <p className="mt-0.5 font-mono text-[11px]">{job.id.slice(0, 12)}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-foreground">{job.tenantName}</p>
                        <p className="font-mono text-[11px] text-muted-foreground">
                          /s/{job.tenantSlug}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex rounded-[4px] px-2 py-0.5 text-[11px] font-medium ${vtonStatusBadgeClass(job.status)}`}
                        >
                          {job.status}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-muted-foreground">
                        {job.quotaRefunded ? (
                          <span className="font-medium text-accent">Đã hoàn quota</span>
                        ) : job.quotaReserved ? (
                          <span>Đã trừ 1 lượt</span>
                        ) : (
                          <span>Không trừ</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right tabular-nums text-foreground">
                        {job.computeMs.toLocaleString('vi-VN')}
                      </td>
                      <td className="px-4 py-3.5 text-right tabular-nums text-foreground">
                        {job.vramPeakMb.toLocaleString('vi-VN')}
                      </td>
                      <td className="max-w-[220px] truncate px-4 py-3.5 text-muted-foreground">
                        {job.errorReason ?? '—'}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        {canCancel ? (
                          <button
                            type="button"
                            onClick={() => {
                              setCancelTarget(job);
                              setCancelReason('Tác vụ kẹt quá thời gian xử lý GPU — hoàn quota');
                            }}
                            className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-[6px] border border-danger/40 px-3 text-xs font-medium text-danger transition-colors hover:bg-danger/10"
                          >
                            <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            Hủy &amp; Hoàn quota
                          </button>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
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

      {/* Modal: Cancel Stuck VTON Job & Refund Quota */}
      {cancelTarget ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-vton-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4"
        >
          <form
            onSubmit={handleConfirmCancelVton}
            className="w-full max-w-md rounded-[8px] border border-border bg-surface p-6 shadow-md"
          >
            <div className="flex items-center justify-between">
              <h2 id="cancel-vton-title" className="text-base font-semibold text-foreground">
                Hủy tác vụ VTON &amp; Hoàn quota
              </h2>
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                aria-label="Đóng hộp thoại"
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-[4px] text-muted-foreground hover:bg-surface-subtle"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              Tác vụ <span className="font-mono font-medium text-foreground">{cancelTarget.id}</span>{' '}
              của cửa hàng <strong className="text-foreground">{cancelTarget.tenantName}</strong>{' '}
              sẽ chuyển sang <span className="font-mono">CANCELLED</span>. Nếu tác vụ đã giữ quota,
              hệ thống sẽ hoàn lại 1 lượt VTON cho cửa hàng và ghi nhận vào{' '}
              <span className="font-mono">audit_logs</span>.
            </p>
            <div className="mt-4">
              <label htmlFor="cancelVtonReason" className="block text-sm font-medium text-foreground">
                Lý do hủy tác vụ (tối thiểu 5 ký tự)
              </label>
              <textarea
                id="cancelVtonReason"
                required
                minLength={5}
                rows={3}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                className="mt-1.5 w-full rounded-[6px] border border-border bg-surface p-3 text-sm text-foreground focus:border-primary focus:outline-none"
              />
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="min-h-11 cursor-pointer rounded-[6px] border border-border bg-surface px-4 text-sm font-medium text-foreground hover:bg-surface-subtle"
              >
                Đóng
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-11 cursor-pointer rounded-[6px] bg-danger px-5 text-sm font-medium text-white disabled:opacity-60"
              >
                {submitting ? 'Đang xử lý...' : 'Xác nhận hủy & Hoàn quota'}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </SuperAdminShell>
  );
}
