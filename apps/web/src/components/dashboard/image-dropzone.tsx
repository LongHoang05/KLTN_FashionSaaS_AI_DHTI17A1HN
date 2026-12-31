'use client';

import { useRef, useState, type DragEvent } from 'react';
import { CheckCircle2, ImagePlus, Loader2, Upload, X } from 'lucide-react';
import { Input } from '@/components/ui';
import {
  processAndUploadImageFile,
  type UploadedImageAnalysis,
} from './media-sku-utils';

interface ImageDropzoneProps {
  tenantId: string;
  accessToken?: string | null;
  value: string;
  label?: string;
  hint?: string;
  showQualityMetrics?: boolean;
  previewClassName?: string;
  metrics?: {
    laplacianScore?: number | null;
    brightnessYv?: number | null;
    poseOk?: boolean | null;
    fileSizeKb?: number | null;
  } | null;
  onChange: (nextUrl: string, nextMetrics?: UploadedImageAnalysis | null) => void;
}

export function ImageDropzone({
  tenantId,
  accessToken,
  value,
  label = 'Ảnh sản phẩm (kéo-thả từ thư mục hoặc chọn file)',
  hint = 'Hỗ trợ JPG, PNG, WebP · Tự tối ưu kích thước & kiểm định độ nét cho Try-On AI',
  showQualityMetrics = true,
  previewClassName = 'h-20 w-16',
  metrics,
  onChange,
}: ImageDropzoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [showUrlInput, setShowUrlInput] = useState(false);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    setUploadError(null);
    try {
      const result = await processAndUploadImageFile(file, { tenantId, accessToken });
      onChange(result.url, result);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Không thể tải ảnh lên.');
    } finally {
      setUploading(false);
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files?.[0];
    void handleFile(file);
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-foreground">{label}</span>
        <button
          type="button"
          onClick={() => setShowUrlInput((prev) => !prev)}
          className="text-[11px] font-medium text-primary hover:underline"
        >
          {showUrlInput ? 'Ẩn ô dán URL' : 'Hoặc dán URL ảnh'}
        </button>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          void handleFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        className={`flex cursor-pointer items-center gap-4 rounded-lg border-2 border-dashed p-3.5 transition-colors ${
          dragging
            ? 'border-accent bg-accent/5'
            : 'border-border bg-surface-subtle hover:border-primary'
        }`}
      >
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={value}
            alt="Ảnh xem trước"
            className={`${previewClassName} shrink-0 rounded-sm border border-border bg-surface object-cover`}
          />
        ) : (
          <div
            className={`flex ${previewClassName} shrink-0 items-center justify-center rounded-sm border border-border bg-surface text-muted-foreground`}
          >
            {uploading ? (
              <Loader2 className="h-5 w-5 animate-spin text-accent" />
            ) : (
              <ImagePlus className="h-5 w-5" />
            )}
          </div>
        )}

        <div className="min-w-0 flex-1">
          {uploading ? (
            <p className="text-xs font-medium text-accent">
              {showQualityMetrics
                ? 'Đang nén ảnh, chấm Laplacian / Y-V và tải lên...'
                : 'Đang nén ảnh và tải lên...'}
            </p>
          ) : value ? (
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-medium text-foreground">
                <CheckCircle2 className="h-3.5 w-3.5 text-success shrink-0" />
                <span className="truncate">Đã chọn ảnh · bấm hoặc kéo ảnh mới để thay</span>
              </div>
              {showQualityMetrics &&
              metrics?.laplacianScore != null &&
              metrics?.brightnessYv != null ? (
                <p className="font-mono text-[11px] text-muted-foreground">
                  Laplacian:{' '}
                  <strong className={metrics.laplacianScore >= 80 ? 'text-success' : 'text-warning'}>
                    {metrics.laplacianScore.toFixed(1)}
                  </strong>{' '}
                  · Y/V: <strong>{metrics.brightnessYv.toFixed(0)}</strong>
                  {metrics.fileSizeKb ? ` · ${metrics.fileSizeKb} KB` : ''}
                </p>
              ) : (
                <p className="truncate font-mono text-[11px] text-muted-foreground">
                  {metrics?.fileSizeKb ? `${metrics.fileSizeKb} KB · ` : ''}
                  {value}
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-0.5">
              <p className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground">
                <Upload className="h-3.5 w-3.5 text-primary" />
                <span>Kéo ảnh từ máy tính thả vào đây hoặc bấm chọn file</span>
              </p>
              <p className="text-[11px] text-muted-foreground">{hint}</p>
            </div>
          )}
        </div>

        {value && !uploading ? (
          <button
            type="button"
            aria-label="Xóa ảnh đã chọn"
            onClick={(e) => {
              e.stopPropagation();
              onChange('', null);
            }}
            className="rounded-sm border border-border bg-surface p-1 text-muted-foreground hover:text-danger"
          >
            <X className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      {showUrlInput ? (
        <Input
          value={value}
          onChange={(e) => onChange(e.target.value, null)}
          placeholder="Hoặc dán đường dẫn ảnh: /images/storefront/... hoặc https://..."
        />
      ) : null}

      {uploadError ? <p className="text-xs text-danger">{uploadError}</p> : null}
    </div>
  );
}
