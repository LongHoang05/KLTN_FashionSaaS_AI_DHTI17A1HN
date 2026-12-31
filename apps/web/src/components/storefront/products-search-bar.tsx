'use client';

import type { ChangeEvent, FormEvent, RefObject } from 'react';
import { ImagePlus, Search, SlidersHorizontal, X } from 'lucide-react';
import { Button } from '@/components/ui';
import { Input } from '@/components/ui/input';

export interface ProductsSearchBarProps {
  tenantSlug: string;
  queryInput: string;
  fileInputRef: RefObject<HTMLInputElement | null>;
  uploadedImagePreview: string | null;
  uploadedImageName: string | null;
  hasUploadedImage: boolean;
  activeBranch: string | null;
  apiLatencyMs: number | null;
  dataSource: 'api' | 'seed';
  onQueryChange: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onImageChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onClearImage: () => void;
  onToggleMobileFilter: () => void;
}

export function ProductsSearchBar({
  tenantSlug,
  queryInput,
  fileInputRef,
  uploadedImagePreview,
  uploadedImageName,
  hasUploadedImage,
  activeBranch,
  apiLatencyMs,
  dataSource,
  onQueryChange,
  onSubmit,
  onImageChange,
  onClearImage,
  onToggleMobileFilter,
}: ProductsSearchBarProps) {
  return (
    <>
      {/* Dual Search Bar */}
      <form
        onSubmit={onSubmit}
        role="search"
        className="flex flex-col gap-2.5 sm:flex-row sm:items-center"
      >
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={queryInput}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Ví dụ: áo sơ mi linen trắng đi làm, quần tây be, giày loafer..."
            aria-label="Tìm kiếm sản phẩm bằng tiếng Việt"
            className="min-h-11 pl-10"
          />
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={onImageChange}
          className="hidden"
          aria-label="Tải ảnh tìm kiếm sản phẩm"
        />

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-11 shrink-0 border-accent text-accent hover:bg-surface-subtle"
          >
            <ImagePlus className="h-4 w-4" aria-hidden="true" />
            <span>Ảnh</span>
          </Button>

          <Button type="submit" variant="primary" className="min-h-11 shrink-0 px-6">
            Tìm
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={onToggleMobileFilter}
            className="min-h-11 shrink-0 lg:hidden"
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            <span>Lọc</span>
          </Button>
        </div>
      </form>

      {/* Uploaded Image Preview Chip */}
      {uploadedImagePreview ? (
        <div className="flex w-fit items-center gap-3 rounded-[6px] border border-border bg-surface-subtle px-3 py-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={uploadedImagePreview}
            alt="Ảnh đang tìm kiếm"
            className="h-10 w-10 rounded-[4px] object-cover"
          />
          <div className="text-xs">
            <p className="font-medium text-foreground">Tìm kiếm theo ảnh</p>
            <p className="max-w-[200px] truncate text-muted-foreground">{uploadedImageName}</p>
          </div>
          <button
            type="button"
            aria-label="Xóa ảnh tìm kiếm"
            onClick={onClearImage}
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[4px] text-muted-foreground hover:bg-surface hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      {/* Active Branch / Fallback Status Bar */}
      <div
        role="status"
        className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-accent/40 bg-surface-subtle px-4 py-2.5 text-xs text-foreground"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium text-accent">
            {activeBranch ? 'Nhánh đang chạy:' : 'Chế độ hiện tại:'}
          </span>
          <span className="font-mono">
            {activeBranch ??
              (hasUploadedImage
                ? 'Đang chờ AI Service FashionCLIP (512d HNSW) · hiển thị danh mục cửa hàng'
                : 'Lọc từ khóa cục bộ (Fallback BM25/tsvector khi AI Service chưa kết nối)')}
          </span>
        </div>
        <div className="flex items-center gap-2 font-mono text-muted-foreground">
          <span>tenant={tenantSlug}</span>
          {typeof apiLatencyMs === 'number' ? <span>· {apiLatencyMs} ms</span> : null}
          {dataSource === 'seed' ? <span>· seed</span> : null}
        </div>
      </div>
    </>
  );
}
