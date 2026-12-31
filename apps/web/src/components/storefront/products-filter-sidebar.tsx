'use client';

import { Sparkles } from 'lucide-react';
import { formatVnd } from '@/lib/format';
import type { StorefrontCategory } from '@/lib/storefront-types';
import { COLOR_FAMILY_OPTIONS, type ColorFamily } from './products-search-helpers';

export interface ProductsFilterSidebarProps {
  categories: StorefrontCategory[];
  selectedCategories: string[];
  maxPrice: number;
  catalogMaxPrice: number;
  selectedColorFamilies: ColorFamily[];
  availableMaterials: string[];
  selectedMaterials: string[];
  onlyArReady: boolean;
  onReset: () => void;
  onToggleCategory: (slug: string) => void;
  onMaxPriceChange: (value: number) => void;
  onToggleColorFamily: (family: ColorFamily) => void;
  onToggleMaterial: (material: string) => void;
  onOnlyArReadyChange: (checked: boolean) => void;
}

export function ProductsFilterSidebar({
  categories,
  selectedCategories,
  maxPrice,
  catalogMaxPrice,
  selectedColorFamilies,
  availableMaterials,
  selectedMaterials,
  onlyArReady,
  onReset,
  onToggleCategory,
  onMaxPriceChange,
  onToggleColorFamily,
  onToggleMaterial,
  onOnlyArReadyChange,
}: ProductsFilterSidebarProps) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground">Bộ lọc</h2>
        <button
          type="button"
          onClick={onReset}
          className="cursor-pointer text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
        >
          Xóa tất cả
        </button>
      </div>

      {/* 05 Fashion Categories */}
      <fieldset className="flex flex-col gap-2.5 border-b border-border pb-5">
        <legend className="mb-1 text-sm font-medium text-foreground">Danh mục</legend>
        {categories.map((cat) => (
          <label
            key={cat.id}
            className="flex min-h-9 cursor-pointer items-center gap-2.5 text-sm text-foreground"
          >
            <input
              type="checkbox"
              checked={selectedCategories.includes(cat.slug)}
              onChange={() => onToggleCategory(cat.slug)}
              className="h-4 w-4 rounded border-border accent-primary"
            />
            <span>{cat.name}</span>
          </label>
        ))}
      </fieldset>

      {/* Price Range */}
      <fieldset className="flex flex-col gap-2.5 border-b border-border pb-5">
        <legend className="mb-1 text-sm font-medium text-foreground">Khoảng giá</legend>
        <div className="flex items-center justify-between text-xs tabular-nums text-muted-foreground">
          <span>0 ₫</span>
          <span className="font-mono font-medium text-foreground">{formatVnd(maxPrice)}</span>
        </div>
        <input
          type="range"
          min={100000}
          max={catalogMaxPrice}
          step={50000}
          value={maxPrice}
          onChange={(e) => onMaxPriceChange(Number(e.target.value))}
          aria-label="Lọc theo giá tối đa"
          className="w-full cursor-pointer accent-primary"
        />
      </fieldset>

      {/* Color Family */}
      <fieldset className="flex flex-col gap-2.5 border-b border-border pb-5">
        <legend className="mb-1 text-sm font-medium text-foreground">Tông màu</legend>
        {COLOR_FAMILY_OPTIONS.map((opt) => (
          <label
            key={opt.value}
            className="flex min-h-9 cursor-pointer items-center gap-2.5 text-sm text-foreground"
          >
            <input
              type="checkbox"
              checked={selectedColorFamilies.includes(opt.value)}
              onChange={() => onToggleColorFamily(opt.value)}
              className="h-4 w-4 rounded border-border accent-primary"
            />
            <span>{opt.label}</span>
          </label>
        ))}
      </fieldset>

      {/* Material */}
      {availableMaterials.length > 0 ? (
        <fieldset className="flex flex-col gap-2.5 border-b border-border pb-5">
          <legend className="mb-1 text-sm font-medium text-foreground">Chất liệu</legend>
          {availableMaterials.map((mat) => (
            <label
              key={mat}
              className="flex min-h-9 cursor-pointer items-center gap-2.5 text-sm text-foreground"
            >
              <input
                type="checkbox"
                checked={selectedMaterials.includes(mat)}
                onChange={() => onToggleMaterial(mat)}
                className="h-4 w-4 rounded border-border accent-primary"
              />
              <span>{mat}</span>
            </label>
          ))}
        </fieldset>
      ) : null}

      {/* AR Ready toggle */}
      <label className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-[6px] border border-border bg-surface-subtle px-3 py-2 text-sm font-medium text-foreground">
        <input
          type="checkbox"
          checked={onlyArReady}
          onChange={(e) => onOnlyArReadyChange(e.target.checked)}
          className="h-4 w-4 rounded border-border accent-accent"
        />
        <Sparkles className="h-4 w-4 text-accent" aria-hidden="true" />
        <span>Chỉ mẫu có AR</span>
      </label>
    </div>
  );
}
