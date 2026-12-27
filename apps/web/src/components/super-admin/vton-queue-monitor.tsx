'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Loader2,
  RefreshCw,
  ShieldAlert,
  X,
  XCircle,
} from 'lucide-react';
import { downloadCsvFile } from './csv-export';
import {
  FALLBACK_VTON_JOBS,
  SuperAdminApiError,
  cancelVtonJobAdmin,
  fetchVtonJobs,
  type VtonJobMonitorItem,
} from './super-admin-api';
import { SuperAdminShell } from './super-admin-shell';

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

function vtonStatusBadgeClass(status: string): string {
  if (status === 'COMPLETED') return 'bg-success/10 text-success';
  if (status === 'CACHE_HIT') return 'bg-accent/10 text-accent';
  if (status === 'QUEUED' || status === 'PROCESSING' || status === 'VALIDATING') {
    return 'bg-warning/15 text-warning';
  }
  return 'bg-danger/10 text-danger';
}

export function SuperAdminVtonQueueMonitor() {
  const [statusFilter, setStatusFilter] = useState('');
  const [jobs, setJobs] = useState<VtonJobMonitorItem[]>(FALLBACK_VTON_JOBS);
  const [loading, setLoading] = useState(true);
  const [isPreviewMode, setIsPreviewMode] = useState(false);

  const [cancelTarget, setCancelTarget] = useState<VtonJobMonitorItem | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const loadJobs = useCallback(async () => {
    setLoading(true);
    try {
      const live = await fetchVtonJobs(statusFilter || undefined, 50);
      setJobs(live);
      setIsPreviewMode(false);
    } catch {
      const filtered = statusFilter
        ? FALLBACK_VTON_JOBS.filter((j) => j.status === statusFilter)
        : FALLBACK_VTON_JOBS;
      setJobs(filtered);
      setIsPreviewMode(true);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    void loadJobs();
  }, [loadJobs]);

  async function handleConfirmCancel(e: React.FormEvent<HTMLFormElement>) {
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
        setJobs((prev) =>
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
          text: `Đã hủy tác vụ VTON ${cancelTarget.id.slice(0, 8)} và hoàn lại 1 lượt quota cho ${cancelTarget.tenantName} (xem trước).`,
        });
      } else {
        const res = await cancelVtonJobAdmin(cancelTarget.id, { reason: cleanReason });
        await loadJobs();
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

  function handleExportCsv() {
    const stamp = new Date().toISOString().slice(0, 10);
    downloadCsvFile(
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
      jobs.map((j) => [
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

  const activeCount = jobs.filter((j) => CANCELLABLE_VTON_STATUSES.has(j.status)).length;
  const completedCount = jobs.filter((j) => j.status === 'COMPLETED').length;
  const cacheHitCount = jobs.filter((j) => j.isCacheHit || j.status === 'CACHE_HIT').length;
  const failedCount = jobs.filter(
    (j) =>
      j.status === 'FAILED' ||
      j.status === 'TIMEOUT' ||
      j.status === 'CANCELLED' ||
      j.status === 'REJECTED',
  ).length;

  return (
    <SuperAdminShell
      title="Hàng đợi GPU VTON (FASHN v1.5)"
      subtitle="Giám sát tiến trình xử lý ảnh thử đồ ảo trên worker GPU (concurrency=1, timeout 90s), hủy tác vụ bị treo và hoàn lại quota cho cửa hàng."
      action={
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadJobs()}
            disabled={loading}
            className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-[6px] border border-border bg-surface px-3.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-subtle disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            Làm mới
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={loading || jobs.length === 0}
            className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-[6px] bg-primary px-4 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-92 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Xuất CSV ({jobs.length})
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
            Đang hiển thị hàng đợi mẫu cục bộ (chưa đăng nhập quyền Super Admin hoặc chưa kết nối
            CSDL).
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
          <p className="text-xs text-muted-foreground">Đang chạy / Đang chờ</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-warning">{activeCount}</p>
        </div>
        <div className="rounded-[8px] border border-border bg-surface p-4">
          <p className="text-xs text-muted-foreground">Hoàn tất (COMPLETED)</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-success">{completedCount}</p>
        </div>
        <div className="rounded-[8px] border border-border bg-surface p-4">
          <p className="text-xs text-muted-foreground">Khớp bộ nhớ đệm (Cache Hit)</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-accent">{cacheHitCount}</p>
        </div>
        <div className="rounded-[8px] border border-border bg-surface p-4">
          <p className="text-xs text-muted-foreground">Lỗi / Timeout / Đã hủy</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-foreground">{failedCount}</p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="mb-5 flex items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          Hiển thị tối đa 50 tác vụ gần nhất trên toàn nền tảng.
        </p>
        <select
          aria-label="Lọc trạng thái tác vụ VTON"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="min-h-11 rounded-[6px] border border-border bg-surface px-3.5 text-xs font-medium text-foreground focus:border-primary focus:outline-none"
        >
          {VTON_STATUS_FILTERS.map((f) => (
            <option key={f.key} value={f.key}>
              {f.label}
            </option>
          ))}
        </select>
      </div>

      {/* Jobs Table */}
      <div className="overflow-x-auto rounded-[8px] border border-border bg-surface">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Đang tải danh sách tác vụ VTON...
          </div>
        ) : jobs.length === 0 ? (
          <div className="py-16 text-center text-sm text-muted-foreground">
            Chưa có tác vụ thử đồ VTON nào phù hợp bộ lọc này.
          </div>
        ) : (
          <table className="w-full min-w-[920px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-border bg-surface-subtle font-medium text-muted-foreground">
                <th className="px-4 py-3">Thời gian &amp; Mã job</th>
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
              {jobs.map((job) => {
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
            onSubmit={handleConfirmCancel}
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
              sẽ chuyển sang <span className="font-mono">CANCELLED</span> và hoàn lại 1 lượt VTON
              nếu đã trừ quota.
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
