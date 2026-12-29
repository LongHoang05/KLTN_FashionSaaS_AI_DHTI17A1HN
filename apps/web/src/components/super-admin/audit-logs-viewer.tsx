'use client';

import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Download, Loader2, RefreshCw, Search } from 'lucide-react';
import { downloadCsvFile } from './csv-export';
import {
  FALLBACK_AUDIT_LOGS,
  fetchAuditLogs,
  type AuditLogItem,
} from './super-admin-api';
import { SuperAdminShell } from './super-admin-shell';

type AuditScopeFilter = 'ALL' | 'TENANT' | 'BILLING' | 'SECURITY_UI' | 'VTON';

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

function matchesAuditScope(action: string, scope: AuditScopeFilter): boolean {
  if (scope === 'ALL') return true;
  if (scope === 'BILLING') {
    return (
      action.includes('PLAN') ||
      action.includes('SUBSCRIPTION') ||
      action.includes('RENEW')
    );
  }
  if (scope === 'SECURITY_UI') {
    return action.includes('PASSWORD') || action.includes('THEME');
  }
  if (scope === 'VTON') {
    return action.includes('VTON');
  }
  return (
    action.includes('TENANT_CREATED') ||
    action.includes('TENANT_APPROVED') ||
    action.includes('TENANT_SUSPENDED') ||
    action.includes('TENANT_REACTIVATED') ||
    action.includes('TENANT_PROVISIONED')
  );
}

export function SuperAdminAuditLogsViewer() {
  const [logs, setLogs] = useState<AuditLogItem[]>(FALLBACK_AUDIT_LOGS);
  const [loading, setLoading] = useState(true);
  const [isPreviewMode, setIsPreviewMode] = useState(false);
  const [search, setSearch] = useState('');
  const [scope, setScope] = useState<AuditScopeFilter>('ALL');

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const live = await fetchAuditLogs(100);
      setLogs(live);
      setIsPreviewMode(false);
    } catch {
      setLogs(FALLBACK_AUDIT_LOGS);
      setIsPreviewMode(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  const filtered = logs.filter((row) => {
    if (!matchesAuditScope(row.action, scope)) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      row.action.toLowerCase().includes(q) ||
      (row.tenantName ?? '').toLowerCase().includes(q) ||
      (row.tenantSlug ?? '').toLowerCase().includes(q) ||
      (row.actorEmail ?? '').toLowerCase().includes(q) ||
      (row.reason ?? '').toLowerCase().includes(q)
    );
  });

  function handleExportCsv() {
    const stamp = new Date().toISOString().slice(0, 10);
    downloadCsvFile(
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
      filtered.map((r) => [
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
  }

  return (
    <SuperAdminShell
      title="Nhật ký kiểm toán (audit_logs)"
      subtitle="Truy vết bất biến mọi thao tác quản trị hệ thống: duyệt/khóa cửa hàng, đổi gói, gia hạn hợp đồng, cấp lại mật khẩu, hỗ trợ giao diện và hủy job VTON."
      action={
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadLogs()}
            disabled={loading}
            className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-[6px] border border-border bg-surface px-3.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-subtle disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            Làm mới
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={loading || filtered.length === 0}
            className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-[6px] bg-primary px-4 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-92 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Xuất CSV ({filtered.length})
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
            Đang hiển thị nhật ký kiểm toán mẫu cục bộ (chưa đăng nhập quyền Super Admin hoặc chưa
            kết nối CSDL).
          </span>
        </div>
      ) : null}

      {/* Search & Category Filters */}
      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative w-full lg:max-w-sm">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo hành động, cửa hàng, email hoặc lý do..."
            aria-label="Tìm kiếm nhật ký kiểm toán"
            className="min-h-11 w-full rounded-[6px] border border-border bg-surface pl-10 pr-3.5 text-sm text-foreground focus:border-primary focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Lọc nhóm kiểm toán">
          {(
            [
              { key: 'ALL', label: 'Tất cả' },
              { key: 'TENANT', label: 'Cửa hàng' },
              { key: 'BILLING', label: 'Gói & Gia hạn' },
              { key: 'SECURITY_UI', label: 'Mật khẩu & Giao diện' },
              { key: 'VTON', label: 'GPU VTON' },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={scope === item.key}
              onClick={() => setScope(item.key)}
              className={`min-h-11 cursor-pointer rounded-[6px] border px-3.5 text-xs font-medium transition-colors ${
                scope === item.key
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-surface text-foreground hover:bg-surface-subtle'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Audit Table */}
      <div className="overflow-x-auto rounded-[8px] border border-border bg-surface">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Đang tải nhật ký kiểm toán...
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center text-sm text-muted-foreground">
            Không tìm thấy bản ghi kiểm toán nào phù hợp.
          </div>
        ) : (
          <table className="w-full min-w-[840px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-border bg-surface-subtle font-medium text-muted-foreground">
                <th className="px-4 py-3">Thời gian</th>
                <th className="px-4 py-3">Hành động</th>
                <th className="px-4 py-3">Cửa hàng</th>
                <th className="px-4 py-3">Người thực hiện</th>
                <th className="px-4 py-3">Lý do / Ghi chú</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.map((row) => (
                <tr key={row.id} className="hover:bg-surface-subtle/60">
                  <td className="px-4 py-3.5 tabular-nums text-muted-foreground">
                    {formatDateTime(row.createdAt)}
                  </td>
                  <td className="px-4 py-3.5">
                    <span className="font-mono font-medium text-foreground">{row.action}</span>
                    <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                      {row.entityType}
                    </p>
                  </td>
                  <td className="px-4 py-3.5 text-foreground">
                    {row.tenantName ?? row.tenantSlug ?? 'Toàn hệ thống'}
                  </td>
                  <td className="px-4 py-3.5">
                    <p className="font-mono text-foreground">{row.actorRole}</p>
                    {row.actorEmail ? (
                      <p className="mt-0.5 text-[11px] text-muted-foreground">{row.actorEmail}</p>
                    ) : null}
                  </td>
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
