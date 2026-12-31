'use client';

import { Modal } from '@/components/ui';
import type { SizeChartRange } from '@/lib/storefront-types';

export interface PdpSizeChartModalProps {
  open: boolean;
  onClose: () => void;
  sizeChartEntries: Array<[string, SizeChartRange]>;
}

export function PdpSizeChartModal({
  open,
  onClose,
  sizeChartEntries,
}: PdpSizeChartModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Hướng dẫn chọn kích cỡ (S–XXL)"
      description="Tham khảo chiều cao (cm) và cân nặng (kg) phù hợp với phom dáng sản phẩm."
    >
      {sizeChartEntries.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Sản phẩm chưa có bảng size chi tiết. Bạn có thể hỏi AI Stylist để được tư vấn thêm.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-[6px] border border-border">
          <table className="w-full text-left text-sm">
            <thead className="bg-surface-subtle text-xs font-semibold uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5">Size</th>
                <th className="px-4 py-2.5">Chiều cao (cm)</th>
                <th className="px-4 py-2.5">Cân nặng (kg)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border tabular-nums">
              {sizeChartEntries.map(([sizeKey, range]) => (
                <tr key={sizeKey} className="bg-surface">
                  <td className="px-4 py-2.5 font-mono font-semibold text-foreground">{sizeKey}</td>
                  <td className="px-4 py-2.5 text-muted-foreground">
                    {range.h[0]} – {range.h[1]} cm
                  </td>
                  <td className="px-4 py-2.5 text-muted-foreground">
                    {range.w[0]} – {range.w[1]} kg
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Modal>
  );
}
