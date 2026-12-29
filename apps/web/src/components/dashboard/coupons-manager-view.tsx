'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Eye, EyeOff, Plus, RefreshCcw } from 'lucide-react';
import {
  Badge,
  Button,
  EmptyState,
  ErrorFallbackState,
  Input,
  Modal,
  Skeleton,
} from '@/components/ui';
import { formatVnd } from '@/lib/format';
import { merchantFetch } from './dashboard-api';
import { useDashboardSession } from './dashboard-context';

interface CouponRow {
  id: string;
  code: string;
  description: string;
  discountType: 'PERCENT' | 'FIXED_AMOUNT';
  discountValue: number;
  maxDiscountVnd: number | null;
  minOrderVnd: number;
  maxUses: number | null;
  usedCount: number;
  isPublicForAi: boolean;
  isActive: boolean;
}

export function CouponsManagerView() {
  const session = useDashboardSession();
  const [coupons, setCoupons] = useState<CouponRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [discountType, setDiscountType] = useState<'PERCENT' | 'FIXED_AMOUNT'>('PERCENT');
  const [discountValue, setDiscountValue] = useState('10');
  const [maxDiscountVnd, setMaxDiscountVnd] = useState('50000');
  const [minOrderVnd, setMinOrderVnd] = useState('399000');
  const [maxUses, setMaxUses] = useState('100');
  const [isPublicForAi, setIsPublicForAi] = useState(true);

  const loadCoupons = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await merchantFetch<CouponRow[]>('/merchant/coupons', {
        tenantId: session.tenantId,
        accessToken: session.accessToken,
      });
      setCoupons(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải danh sách voucher.');
    } finally {
      setLoading(false);
    }
  }, [session.tenantId, session.accessToken]);

  useEffect(() => {
    void loadCoupons();
  }, [loadCoupons]);

  async function handleCreateCoupon(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      await merchantFetch('/merchant/coupons', {
        tenantId: session.tenantId,
        accessToken: session.accessToken,
        method: 'POST',
        body: {
          code: code.trim().toUpperCase(),
          description: description.trim(),
          discountType,
          discountValue: Number(discountValue),
          ...(discountType === 'PERCENT' && maxDiscountVnd
            ? { maxDiscountVnd: Number(maxDiscountVnd) }
            : {}),
          minOrderVnd: Number(minOrderVnd) || 0,
          ...(maxUses ? { maxUses: Number(maxUses) } : {}),
          isPublicForAi,
          isActive: true,
        },
      });
      setCode('');
      setDescription('');
      setCreateOpen(false);
      await loadCoupons();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Không thể tạo mã giảm giá.');
    } finally {
      setSaving(false);
    }
  }

  async function handleToggle(coupon: CouponRow, field: 'isPublicForAi' | 'isActive') {
    try {
      await merchantFetch(`/merchant/coupons/${coupon.id}`, {
        tenantId: session.tenantId,
        accessToken: session.accessToken,
        method: 'PATCH',
        body: { [field]: !coupon[field] },
      });
      await loadCoupons();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật mã giảm giá.');
    }
  }

  if (loading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (error) {
    return (
      <ErrorFallbackState
        code="COUPONS_LOAD_FAILED"
        title="Không thể tải danh sách mã giảm giá"
        description={error}
        action={
          <Button variant="outline" size="sm" onClick={() => void loadCoupons()}>
            <RefreshCcw className="h-4 w-4" />
            <span>Thử lại</span>
          </Button>
        }
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Quản lý Voucher &amp; Cờ Công Khai AI (`is_public_for_ai`)
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Tool `search_coupons` của AI Stylist CHỈ giới thiệu các mã bật `is_public_for_ai = true`
            (ẩn tuyệt đối các mã VIP nội bộ như `VIPNOIBO`)
          </p>
        </div>
        <Button variant="primary" onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          <span>Tạo voucher mới</span>
        </Button>
      </header>

      {coupons.length === 0 ? (
        <EmptyState
          title="Chưa có mã giảm giá nào"
          description="Tạo mã ưu đãi đầu tiên và chọn hiển thị công khai cho AI Stylist hoặc giữ kín cho khách VIP."
          action={
            <Button variant="primary" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              <span>Tạo voucher mới</span>
            </Button>
          }
        />
      ) : (
        <div className="overflow-hidden rounded-lg border border-border bg-surface">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] border-collapse text-left">
              <thead>
                <tr className="border-b border-border bg-surface-subtle font-mono text-xs uppercase text-muted-foreground">
                  <th className="px-5 py-3 font-medium">Mã Voucher</th>
                  <th className="px-5 py-3 font-medium">Mức giảm &amp; Điều kiện</th>
                  <th className="px-5 py-3 font-medium">Lượt dùng</th>
                  <th className="px-5 py-3 font-medium">AI Stylist (`is_public_for_ai`)</th>
                  <th className="px-5 py-3 font-medium">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-sm">
                {coupons.map((coupon) => (
                  <tr key={coupon.id}>
                    <td className="px-5 py-4">
                      <p className="font-mono font-semibold text-primary">{coupon.code}</p>
                      <p className="text-xs text-muted-foreground">{coupon.description || '—'}</p>
                    </td>
                    <td className="px-5 py-4 font-mono text-xs tabular-nums text-foreground">
                      {coupon.discountType === 'PERCENT'
                        ? `Giảm ${coupon.discountValue}%${coupon.maxDiscountVnd ? ` (tối đa ${formatVnd(coupon.maxDiscountVnd)})` : ''}`
                        : `Giảm ${formatVnd(coupon.discountValue)}`}
                      <p className="text-muted-foreground">
                        Đơn tối thiểu: {formatVnd(coupon.minOrderVnd)}
                      </p>
                    </td>
                    <td className="px-5 py-4 font-mono text-xs tabular-nums text-foreground">
                      {coupon.usedCount} / {coupon.maxUses ?? '∞'}
                    </td>
                    <td className="px-5 py-4">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => void handleToggle(coupon, 'isPublicForAi')}
                      >
                        {coupon.isPublicForAi ? (
                          <>
                            <Eye className="h-4 w-4 text-accent" />
                            <span>Công khai cho AI</span>
                          </>
                        ) : (
                          <>
                            <EyeOff className="h-4 w-4 text-muted-foreground" />
                            <span>Nội bộ (Ẩn AI)</span>
                          </>
                        )}
                      </Button>
                    </td>
                    <td className="px-5 py-4">
                      <button
                        type="button"
                        onClick={() => void handleToggle(coupon, 'isActive')}
                        className="cursor-pointer"
                      >
                        <Badge variant={coupon.isActive ? 'success' : 'outline'}>
                          {coupon.isActive ? 'Đang chạy' : 'Tạm tắt'}
                        </Badge>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Tạo mã giảm giá mới"
        description="Thiết lập điều kiện áp dụng và quyền hiển thị với AI Stylist."
      >
        <form onSubmit={(e) => void handleCreateCoupon(e)} className="space-y-3.5">
          {formError ? <p className="text-xs text-danger">{formError}</p> : null}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">Mã (IN HOA)</label>
              <Input
                required
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="SALE15"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">Loại giảm</label>
              <select
                value={discountType}
                onChange={(e) => setDiscountType(e.target.value as 'PERCENT' | 'FIXED_AMOUNT')}
                className="min-h-11 w-full rounded-md border border-border bg-surface px-3 text-sm text-foreground"
              >
                <option value="PERCENT">Phần trăm (%)</option>
                <option value="FIXED_AMOUNT">Số tiền cố định (VNĐ)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-foreground">Mô tả ngắn</label>
            <Input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Giảm 10% tối đa 50k cho đơn từ 399k"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">Giá trị</label>
              <Input
                required
                type="number"
                min={1}
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">Giảm tối đa</label>
              <Input
                type="number"
                disabled={discountType !== 'PERCENT'}
                value={maxDiscountVnd}
                onChange={(e) => setMaxDiscountVnd(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">Đơn tối thiểu</label>
              <Input
                type="number"
                min={0}
                value={minOrderVnd}
                onChange={(e) => setMinOrderVnd(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">Giới hạn lượt</label>
              <Input
                type="number"
                min={1}
                value={maxUses}
                onChange={(e) => setMaxUses(e.target.value)}
              />
            </div>
            <div className="flex items-end pb-2">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-foreground">
                <input
                  type="checkbox"
                  checked={isPublicForAi}
                  onChange={(e) => setIsPublicForAi(e.target.checked)}
                  className="h-4 w-4 accent-primary"
                />
                <span>Công khai cho AI (`is_public_for_ai`)</span>
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Hủy
            </Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'Đang lưu...' : 'Tạo voucher'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
