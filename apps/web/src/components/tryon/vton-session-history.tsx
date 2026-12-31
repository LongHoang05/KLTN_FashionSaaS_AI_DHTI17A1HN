import { Clock } from 'lucide-react';

export function VtonSessionHistory() {
  return (
    <section className="border-t border-border pt-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-foreground">
          Lịch sử thử đồ trong phiên (tự động xóa sau 24h)
        </h2>
        <span className="font-mono text-xs text-muted-foreground">Tối đa 3 kết quả gần nhất</span>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {[1, 2, 3].map((slot) => (
          <div
            key={slot}
            className="flex items-center gap-3 rounded-lg border border-dashed border-border bg-surface-subtle p-3.5"
          >
            <div className="flex h-14 w-11 shrink-0 items-center justify-center rounded-sm border border-border bg-surface text-muted-foreground">
              <Clock className="h-4 w-4 opacity-50" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-foreground">Ô chờ kết quả #{slot}</p>
              <p className="font-mono text-[11px] text-muted-foreground">Chưa có phiên thử AI</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
