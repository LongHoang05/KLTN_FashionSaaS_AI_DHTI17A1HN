'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertTriangle, ArrowUpDown, RefreshCcw, Users } from 'lucide-react';
import {
  Badge,
  Button,
  EmptyState,
  ErrorFallbackState,
  Input,
  Modal,
  Skeleton,
} from '@/components/ui';
import { merchantFetch } from './dashboard-api';
import { useDashboardSession } from './dashboard-context';

interface InventorySkuRow {
  id: string;
  sku: string;
  colorName: string;
  size: string;
  onHandQty: number;
  reservedQty: number;
  availableQty: number;
  lowStockThreshold: number;
  isLowStock: boolean;
  product: { name: string; slug: string };
}

interface InventoryTxRow {
  id: string;
  txType: string;
  deltaQty: number;
  balanceAfter: number;
  note: string | null;
  createdAt: string;
  variant: { sku: string; size: string; product: { name: string } };
}

interface StaffMemberRow {
  id: string;
  role: string;
  isActive: boolean;
  permissions: Record<string, boolean>;
  user: { id: string; email: string; fullName: string; phone: string | null };
}

const PERMISSION_KEYS = [
  { key: 'view_stock', label: 'Xem kho' },
  { key: 'update_order', label: 'Xử lý đơn' },
  { key: 'manage_products', label: 'Sửa SP' },
  { key: 'handle_chat', label: 'Tiếp nhận chat' },
];

export function StaffInventoryView() {
  const session = useDashboardSession();
  const [tab, setTab] = useState<'inventory' | 'staff'>('inventory');
  const [inventory, setInventory] = useState<InventorySkuRow[]>([]);
  const [transactions, setTransactions] = useState<InventoryTxRow[]>([]);
  const [staff, setStaff] = useState<StaffMemberRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [adjustTarget, setAdjustTarget] = useState<InventorySkuRow | null>(null);
  const [txType, setTxType] = useState<'RESTOCK' | 'MANUAL_ADJUST'>('RESTOCK');
  const [deltaQty, setDeltaQty] = useState('10');
  const [note, setNote] = useState('Nhập bổ sung hàng mới');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [inv, txs, members] = await Promise.all([
        merchantFetch<InventorySkuRow[]>('/merchant/inventory', {
          tenantId: session.tenantId,
          accessToken: session.accessToken,
        }),
        merchantFetch<InventoryTxRow[]>('/merchant/inventory/transactions', {
          tenantId: session.tenantId,
          accessToken: session.accessToken,
        }),
        merchantFetch<StaffMemberRow[]>('/merchant/staff', {
          tenantId: session.tenantId,
          accessToken: session.accessToken,
        }),
      ]);
      setInventory(inv);
      setTransactions(txs);
      setStaff(members);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải dữ liệu kho và nhân sự.');
    } finally {
      setLoading(false);
    }
  }, [session.tenantId, session.accessToken]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function handleAdjustSubmit(event: FormEvent) {
    event.preventDefault();
    if (!adjustTarget) return;
    setSaving(true);
    setFormError(null);
    try {
      await merchantFetch('/merchant/inventory/adjust', {
        tenantId: session.tenantId,
        accessToken: session.accessToken,
        actorId: session.actorId,
        method: 'POST',
        body: {
          variantId: adjustTarget.id,
          txType,
          deltaQty: Number(deltaQty),
          note: note.trim(),
        },
      });
      setAdjustTarget(null);
      await loadAll();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Điều chỉnh kho thất bại.');
    } finally {
      setSaving(false);
    }
  }

  async function handleTogglePermission(member: StaffMemberRow, permKey: string) {
    const nextPerms = {
      ...(member.permissions ?? {}),
      [permKey]: !member.permissions?.[permKey],
    };
    try {
      await merchantFetch(`/merchant/staff/${member.id}`, {
        tenantId: session.tenantId,
        accessToken: session.accessToken,
        method: 'PATCH',
        body: { permissions: nextPerms },
      });
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật quyền Staff.');
    }
  }

  if (loading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  if (error) {
    return (
      <ErrorFallbackState
        code="INVENTORY_STAFF_FAILED"
        title="Không thể tải dữ liệu kho & nhân sự"
        description={error}
        action={
          <Button variant="outline" size="sm" onClick={() => void loadAll()}>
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
            Kho hàng Bất biến &amp; Phân quyền Nhân sự (`SCR-17`)
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Theo dõi tồn khả dụng (`on_hand - reserved`), cảnh báo tồn thấp, nhật ký kho bất biến và
            quyền JSONB của Staff
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant={tab === 'inventory' ? 'primary' : 'outline'}
            onClick={() => setTab('inventory')}
          >
            <ArrowUpDown className="h-4 w-4" />
            <span>Kho &amp; Nhật ký ({inventory.length})</span>
          </Button>
          <Button
            variant={tab === 'staff' ? 'primary' : 'outline'}
            onClick={() => setTab('staff')}
          >
            <Users className="h-4 w-4" />
            <span>Nhân sự ({staff.length})</span>
          </Button>
        </div>
      </header>

      {tab === 'inventory' ? (
        <div className="flex flex-col gap-6">
          {inventory.length === 0 ? (
            <EmptyState
              title="Chưa có biến thể SKU trong kho"
              description="Tạo sản phẩm và biến thể SKU ở mục Sản phẩm để bắt đầu theo dõi tồn kho."
            />
          ) : (
            <div className="overflow-hidden rounded-lg border border-border bg-surface">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[700px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-border bg-surface-subtle font-mono text-xs uppercase text-muted-foreground">
                      <th className="px-5 py-3 font-medium">SKU / Sản phẩm</th>
                      <th className="px-5 py-3 font-medium">Tồn thực (`on_hand`)</th>
                      <th className="px-5 py-3 font-medium">Đang giữ (`TTL 15p`)</th>
                      <th className="px-5 py-3 font-medium">Khả dụng</th>
                      <th className="px-5 py-3 font-medium">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border text-sm">
                    {inventory.map((row) => (
                      <tr key={row.id}>
                        <td className="px-5 py-3.5">
                          <p className="font-mono text-xs font-semibold text-primary">{row.sku}</p>
                          <p className="text-xs text-muted-foreground">
                            {row.product.name} · {row.colorName} / {row.size}
                          </p>
                        </td>
                        <td className="px-5 py-3.5 font-mono tabular-nums">{row.onHandQty}</td>
                        <td className="px-5 py-3.5 font-mono tabular-nums text-muted-foreground">
                          {row.reservedQty}
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-2 font-mono tabular-nums">
                            <span className="font-semibold text-foreground">{row.availableQty}</span>
                            {row.isLowStock ? (
                              <Badge variant="warning">
                                <AlertTriangle className="h-3 w-3" />
                                Tồn thấp (≤{row.lowStockThreshold})
                              </Badge>
                            ) : null}
                          </div>
                        </td>
                        <td className="px-5 py-3.5">
                          <Button variant="outline" size="sm" onClick={() => setAdjustTarget(row)}>
                            Nhập / Kiểm kê
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Immutable Inventory Ledger */}
          <section className="overflow-hidden rounded-lg border border-border bg-surface">
            <div className="border-b border-border px-5 py-4">
              <h2 className="text-base font-semibold text-foreground">
                Nhật ký kho bất biến (`inventory_transactions`)
              </h2>
            </div>
            {transactions.length === 0 ? (
              <p className="p-5 text-sm text-muted-foreground">
                Chưa có giao dịch nhập/xuất kho nào được ghi nhận.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-border bg-surface-subtle font-mono text-xs uppercase text-muted-foreground">
                      <th className="px-5 py-2.5 font-medium">SKU</th>
                      <th className="px-5 py-2.5 font-medium">Loại</th>
                      <th className="px-5 py-2.5 font-medium">Biến động</th>
                      <th className="px-5 py-2.5 font-medium">Số dư sau</th>
                      <th className="px-5 py-2.5 font-medium">Ghi chú</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border font-mono text-xs tabular-nums">
                    {transactions.map((tx) => (
                      <tr key={tx.id}>
                        <td className="px-5 py-3 text-foreground">{tx.variant.sku}</td>
                        <td className="px-5 py-3 text-muted-foreground">{tx.txType}</td>
                        <td
                          className={`px-5 py-3 font-semibold ${
                            tx.deltaQty >= 0 ? 'text-success' : 'text-danger'
                          }`}
                        >
                          {tx.deltaQty >= 0 ? `+${tx.deltaQty}` : tx.deltaQty}
                        </td>
                        <td className="px-5 py-3 text-foreground">{tx.balanceAfter}</td>
                        <td className="px-5 py-3 font-sans text-muted-foreground">
                          {tx.note ?? '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-border bg-surface">
          {staff.length === 0 ? (
            <div className="p-6">
              <EmptyState
                title="Chưa có tài khoản nhân sự nào"
                description="Danh sách Tenant Admin và Staff của cửa hàng sẽ hiển thị tại đây."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-border bg-surface-subtle font-mono text-xs uppercase text-muted-foreground">
                    <th className="px-5 py-3 font-medium">Nhân sự</th>
                    <th className="px-5 py-3 font-medium">Vai trò</th>
                    <th className="px-5 py-3 font-medium">Phân quyền JSONB (Staff)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border text-sm">
                  {staff.map((member) => (
                    <tr key={member.id}>
                      <td className="px-5 py-4">
                        <p className="font-medium text-foreground">{member.user.fullName}</p>
                        <p className="font-mono text-xs text-muted-foreground">
                          {member.user.email}
                        </p>
                      </td>
                      <td className="px-5 py-4">
                        <Badge variant={member.role === 'TENANT_ADMIN' ? 'primary' : 'outline'}>
                          {member.role}
                        </Badge>
                      </td>
                      <td className="px-5 py-4">
                        {member.role === 'TENANT_ADMIN' ? (
                          <span className="text-xs text-muted-foreground">
                            Toàn quyền quản trị trong cửa hàng (FORCE RLS)
                          </span>
                        ) : (
                          <div className="flex flex-wrap gap-3">
                            {PERMISSION_KEYS.map((perm) => (
                              <label
                                key={perm.key}
                                className="flex min-h-11 cursor-pointer items-center gap-2 text-xs text-foreground"
                              >
                                <input
                                  type="checkbox"
                                  checked={Boolean(member.permissions?.[perm.key])}
                                  onChange={() => void handleTogglePermission(member, perm.key)}
                                  className="h-4 w-4 accent-primary"
                                />
                                <span>{perm.label}</span>
                              </label>
                            ))}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Restock / Stocktake Modal */}
      <Modal
        open={Boolean(adjustTarget)}
        onClose={() => setAdjustTarget(null)}
        title={`Điều chỉnh kho — ${adjustTarget?.sku ?? ''}`}
        description="Mọi thay đổi tồn kho đều tạo bản ghi bất biến trong inventory_transactions."
      >
        <form onSubmit={(e) => void handleAdjustSubmit(e)} className="space-y-3.5">
          {formError ? <p className="text-xs text-danger">{formError}</p> : null}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">Loại giao dịch</label>
              <select
                value={txType}
                onChange={(e) => setTxType(e.target.value as 'RESTOCK' | 'MANUAL_ADJUST')}
                className="min-h-11 w-full rounded-md border border-border bg-surface px-3 text-sm text-foreground"
              >
                <option value="RESTOCK">RESTOCK (Nhập hàng)</option>
                <option value="MANUAL_ADJUST">MANUAL_ADJUST (Kiểm kê +/-)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">
                Số lượng thay đổi (+/-)
              </label>
              <Input
                required
                type="number"
                value={deltaQty}
                onChange={(e) => setDeltaQty(e.target.value)}
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-foreground">Ghi chú kiểm kê</label>
            <Input required value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setAdjustTarget(null)}>
              Hủy
            </Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'Đang ghi sổ...' : 'Xác nhận ghi sổ kho'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
