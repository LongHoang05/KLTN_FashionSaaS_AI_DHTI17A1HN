'use client';

import type { RefObject } from 'react';
import { ImagePlus } from 'lucide-react';

export interface UploadedPortraitMeta {
  previewUrl: string;
  fileName: string;
  sizeBytes: number;
  width: number;
  height: number;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export interface VtonUploadCardProps {
  fileInputRef: RefObject<HTMLInputElement | null>;
  portrait: UploadedPortraitMeta | null;
  uploadError: string | null;
  onFileChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
}

export function VtonUploadCard({
  fileInputRef,
  portrait,
  uploadError,
  onFileChange,
}: VtonUploadCardProps) {
  return (
    <div className="flex flex-col gap-4 rounded-lg border border-border bg-surface-subtle p-5">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={onFileChange}
        className="sr-only"
      />

      {portrait ? (
        <div className="flex items-center gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={portrait.previewUrl}
            alt="Ảnh toàn thân đã tải lên"
            className="h-20 w-16 shrink-0 rounded-sm border border-border object-cover object-top"
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-foreground">{portrait.fileName}</p>
            <p className="font-mono text-xs tabular-nums text-muted-foreground">
              {portrait.width} × {portrait.height} px · {formatFileSize(portrait.sizeBytes)}
            </p>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="mt-2 rounded-sm border border-border bg-surface px-3 py-1 text-xs font-medium text-foreground transition-colors hover:bg-surface-subtle"
            >
              Đổi ảnh khác
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="flex min-h-[120px] w-full flex-col items-center justify-center gap-2 rounded-md border-2 border-dashed border-border bg-surface px-4 py-6 text-center transition-colors hover:border-accent"
        >
          <ImagePlus className="h-6 w-6 text-accent" aria-hidden="true" />
          <span className="text-sm font-medium text-foreground">
            Tải lên 01 ảnh toàn thân (JPG / PNG / WebP)
          </span>
          <span className="font-mono text-[11px] text-muted-foreground">
            Tối đa 10 MB · Tự xóa sau tối đa 24 giờ
          </span>
        </button>
      )}

      {uploadError && (
        <p role="alert" className="text-xs text-danger">
          {uploadError}
        </p>
      )}

      <div className="flex flex-col gap-1 border-t border-border pt-3 font-mono text-[11px]">
        {portrait ? (
          <>
            <span className="text-accent">
              ✓ Đã đọc kích thước ảnh: {portrait.width} × {portrait.height} px
            </span>
            <span className="text-muted-foreground">
              • Kiểm tra độ nét Laplacian &amp; tư thế MediaPipe sẽ chạy khi gắn worker AI.
            </span>
          </>
        ) : (
          <span className="text-muted-foreground">
            • Pre-check ảnh (độ nét Laplacian, ánh sáng, tư thế) sẽ hiển thị sau khi tải ảnh.
          </span>
        )}
      </div>
    </div>
  );
}
