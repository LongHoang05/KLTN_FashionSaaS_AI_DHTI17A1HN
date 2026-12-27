'use client';

import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, Pencil, ShieldAlert, X } from 'lucide-react';
import {
  FALLBACK_PLANS,
  SuperAdminApiError,
  fetchPlans,
  patchPlanConfig,
  type PlatformPlanItem,
} from './super-admin-api';
import { SuperAdminShell } from './super-admin-shell';

function formatVnd(amount: number): string {
  if (amount === 0) return 'Miễn phí';
  return `${amount.toLocaleString('vi-VN')}đ / tháng`;
}

export function SuperAdminPlansManager() {
  const [plans, setPlans] = useState<PlatformPlanItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [isPreviewMode, setIsPreviewMode] = useState(false);

  const [editing, setEditing] = useState<PlatformPlanItem | null>(null);
  const [name, setName] = useState('');
  const [priceVndMonth, setPriceVndMonth] = useState(0);
  const [maxProducts, setMaxProducts] = useState(0);
  const [maxStaff, setMaxStaff] = useState(0);
  const [maxVtonMonthly, setMaxVtonMonthly] = useState(0);
  const [maxGpuSeconds, setMaxGpuSeconds] = useState(0);
  const [maxLlmTokens, setMaxLlmTokens] = useState(0);
  const [reason, setReason] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  async function loadPlans() {
    setLoading(true);
    try {
      const live = await fetchPlans();
      setPlans(live);
      setIsPreviewMode(false);
    } catch {
      setPlans(FALLBACK_PLANS);
      setIsPreviewMode(true);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadPlans();
  }, []);

  function openEdit(plan: PlatformPlanItem) {
    setEditing(plan);
    setName(plan.name);
    setPriceVndMonth(plan.priceVndMonth);
    setMaxProducts(plan.maxProducts);
    setMaxStaff(plan.maxStaff);
    setMaxVtonMonthly(plan.maxVtonMonthly);
    setMaxGpuSeconds(plan.maxGpuSeconds);
    setMaxLlmTokens(plan.maxLlmTokens);
    setReason('');
  }

  async function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editing) return;
    setSubmitting(true);
    setFeedback(null);

    try {
      if (isPreviewMode) {
        setPlans((prev) =>
          prev.map((p) =>
            p.id === editing.id
              ? {
                  ...p,
                  name: name.trim(),
                  priceVndMonth,
                  maxProducts,
                  maxStaff,
                  maxVtonMonthly,
                  maxGpuSeconds,
                  maxLlmTokens,
                }
              : p,
          ),
        );
        setFeedback({ kind: 'ok', text: `Đã cập nhật gói ${editing.code} (chế độ xem trước).` });
      } else {
        await patchPlanConfig(editing.id, {
          name: name.trim(),
          priceVndMonth,
          maxProducts,
          maxStaff,
          maxVtonMonthly,
          maxGpuSeconds,
          maxLlmTokens,
          reason: reason.trim(),
        });
        await loadPlans();
        setFeedback({
          kind: 'ok',
          text: `Đã lưu định mức mới cho gói ${editing.code} và ghi nhật ký kiểm toán.`,
        });
      }
      setEditing(null);
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof SuperAdminApiError ? err.message : 'Không thể cập nhật gói thuê bao.',
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SuperAdminShell
      title="Gói thuê bao & Định mức tài nguyên"
      subtitle="Cấu hình trực tiếp giới hạn sản phẩm, nhân sự, lượt thử đồ AI VTON, giây GPU và tokens LLM cho từng gói."
    >
      {isPreviewMode ? (
        <div
          role="status"
          className="mb-5 flex items-start gap-2.5 rounded-[8px] border border-warning/40 bg-warning/10 px-4 py-3 text-xs text-warning"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Đang xem trước dữ liệu cục bộ — đăng nhập Super Admin tại{' '}
            <span className="font-mono">/login</span> để lưu trực tiếp xuống Supabase.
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

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-[8px] border border-border bg-surface py-16 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          Đang tải danh sách gói thuê bao...
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {plans.map((plan) => (
            <section
              key={plan.id}
              className="flex flex-col justify-between rounded-[8px] border border-border bg-surface p-6"
            >
              <div>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <span className="inline-flex rounded-[4px] border border-border bg-surface-subtle px-2.5 py-0.5 font-mono text-xs font-semibold text-foreground">
                      {plan.code}
                    </span>
                    <h2 className="mt-2.5 text-lg font-semibold text-foreground">{plan.name}</h2>
                    <p className="mt-1 text-2xl font-semibold tabular-nums text-primary">
                      {formatVnd(plan.priceVndMonth)}
                    </p>
                  </div>
                  <span className="rounded-[4px] bg-accent/10 px-2.5 py-1 text-xs font-medium text-accent">
                    {plan.tenantCount} cửa hàng đang dùng
                  </span>
                </div>

                <dl className="mt-6 grid grid-cols-2 gap-3 border-t border-border pt-5 text-xs">
                  <div className="rounded-[6px] bg-surface-subtle p-3">
                    <dt className="text-muted-foreground">Sản phẩm tối đa</dt>
                    <dd className="mt-1 text-base font-semibold tabular-nums text-foreground">
                      {plan.maxProducts.toLocaleString('vi-VN')}
                    </dd>
                  </div>
                  <div className="rounded-[6px] bg-surface-subtle p-3">
                    <dt className="text-muted-foreground">Nhân viên tối đa</dt>
                    <dd className="mt-1 text-base font-semibold tabular-nums text-foreground">
                      {plan.maxStaff.toLocaleString('vi-VN')}
                    </dd>
                  </div>
                  <div className="rounded-[6px] bg-surface-subtle p-3">
                    <dt className="text-muted-foreground">Lượt thử đồ AI (VTON/tháng)</dt>
                    <dd className="mt-1 text-base font-semibold tabular-nums text-foreground">
                      {plan.maxVtonMonthly.toLocaleString('vi-VN')}
                    </dd>
                  </div>
                  <div className="rounded-[6px] bg-surface-subtle p-3">
                    <dt className="text-muted-foreground">Hạn mức GPU (giây/tháng)</dt>
                    <dd className="mt-1 text-base font-semibold tabular-nums text-foreground">
                      {plan.maxGpuSeconds.toLocaleString('vi-VN')}s
                    </dd>
                  </div>
                  <div className="col-span-2 rounded-[6px] bg-surface-subtle p-3">
                    <dt className="text-muted-foreground">Hạn mức LLM AI Stylist (tokens/tháng)</dt>
                    <dd className="mt-1 text-base font-semibold tabular-nums text-foreground">
                      {plan.maxLlmTokens.toLocaleString('vi-VN')} tokens
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="mt-6 border-t border-border pt-4">
                <button
                  type="button"
                  onClick={() => openEdit(plan)}
                  className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-[6px] border border-border bg-surface px-4 text-sm font-medium text-foreground transition-colors hover:bg-surface-subtle"
                >
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                  Chỉnh sửa định mức gói {plan.code}
                </button>
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Edit Plan Modal */}
      {editing ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-plan-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4"
        >
          <form
            onSubmit={handleSave}
            className="w-full max-w-lg rounded-[8px] border border-border bg-surface p-6 shadow-md"
          >
            <div className="flex items-center justify-between">
              <h2 id="edit-plan-title" className="text-base font-semibold text-foreground">
                Cập nhật gói {editing.code}
              </h2>
              <button
                type="button"
                onClick={() => setEditing(null)}
                aria-label="Đóng hộp thoại"
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-[4px] text-muted-foreground hover:bg-surface-subtle"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="planName" className="block text-xs font-medium text-foreground">
                  Tên hiển thị gói
                </label>
                <input
                  id="planName"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 min-h-10 w-full rounded-[6px] border border-border bg-surface px-3 text-sm"
                />
              </div>

              <div>
                <label htmlFor="planPrice" className="block text-xs font-medium text-foreground">
                  Giá gói (VND/tháng)
                </label>
                <input
                  id="planPrice"
                  type="number"
                  min={0}
                  required
                  value={priceVndMonth}
                  onChange={(e) => setPriceVndMonth(Number(e.target.value))}
                  className="mt-1 min-h-10 w-full rounded-[6px] border border-border bg-surface px-3 text-sm tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="planMaxProd" className="block text-xs font-medium text-foreground">
                  Sản phẩm tối đa
                </label>
                <input
                  id="planMaxProd"
                  type="number"
                  min={0}
                  required
                  value={maxProducts}
                  onChange={(e) => setMaxProducts(Number(e.target.value))}
                  className="mt-1 min-h-10 w-full rounded-[6px] border border-border bg-surface px-3 text-sm tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="planMaxStaff" className="block text-xs font-medium text-foreground">
                  Nhân viên tối đa
                </label>
                <input
                  id="planMaxStaff"
                  type="number"
                  min={0}
                  required
                  value={maxStaff}
                  onChange={(e) => setMaxStaff(Number(e.target.value))}
                  className="mt-1 min-h-10 w-full rounded-[6px] border border-border bg-surface px-3 text-sm tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="planMaxVton" className="block text-xs font-medium text-foreground">
                  Lượt VTON / tháng
                </label>
                <input
                  id="planMaxVton"
                  type="number"
                  min={0}
                  required
                  value={maxVtonMonthly}
                  onChange={(e) => setMaxVtonMonthly(Number(e.target.value))}
                  className="mt-1 min-h-10 w-full rounded-[6px] border border-border bg-surface px-3 text-sm tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="planMaxGpu" className="block text-xs font-medium text-foreground">
                  Giây GPU / tháng
                </label>
                <input
                  id="planMaxGpu"
                  type="number"
                  min={0}
                  required
                  value={maxGpuSeconds}
                  onChange={(e) => setMaxGpuSeconds(Number(e.target.value))}
                  className="mt-1 min-h-10 w-full rounded-[6px] border border-border bg-surface px-3 text-sm tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="planMaxLlm" className="block text-xs font-medium text-foreground">
                  LLM Tokens / tháng
                </label>
                <input
                  id="planMaxLlm"
                  type="number"
                  min={0}
                  required
                  value={maxLlmTokens}
                  onChange={(e) => setMaxLlmTokens(Number(e.target.value))}
                  className="mt-1 min-h-10 w-full rounded-[6px] border border-border bg-surface px-3 text-sm tabular-nums"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="planEditReason" className="block text-xs font-medium text-foreground">
                  Lý do điều chỉnh (ghi vào audit_logs)
                </label>
                <input
                  id="planEditReason"
                  required
                  minLength={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Ví dụ: Tăng hạn mức VTON gói PRO từ 200 lên 300 lượt/tháng"
                  className="mt-1 min-h-10 w-full rounded-[6px] border border-border bg-surface px-3 text-sm"
                />
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="min-h-11 cursor-pointer rounded-[6px] border border-border bg-surface px-4 text-sm font-medium text-foreground"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-11 cursor-pointer rounded-[6px] bg-primary px-5 text-sm font-medium text-primary-foreground disabled:opacity-60"
              >
                {submitting ? 'Đang lưu...' : 'Lưu thay đổi'}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </SuperAdminShell>
  );
}
