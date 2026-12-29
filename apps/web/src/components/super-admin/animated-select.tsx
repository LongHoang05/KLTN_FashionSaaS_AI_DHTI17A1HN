'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export interface AnimatedSelectOption<T extends string = string> {
  value: T;
  label: string;
}

interface AnimatedSelectProps<T extends string = string> {
  id?: string;
  ariaLabel: string;
  value: T;
  options: ReadonlyArray<AnimatedSelectOption<T>>;
  onChange: (nextValue: T) => void;
  className?: string;
  buttonClassName?: string;
}

export function AnimatedSelect<T extends string = string>({
  id,
  ariaLabel,
  value,
  options,
  onChange,
  className = '',
  buttonClassName = '',
}: AnimatedSelectProps<T>) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    function handleClickOutside(event: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const selected = options.find((opt) => opt.value === value) ?? options[0];

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        id={id}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`inline-flex min-h-11 w-full cursor-pointer items-center justify-between gap-2.5 rounded-[6px] border bg-surface px-3.5 text-left text-xs font-medium text-foreground transition-colors focus:outline-none ${
          open
            ? 'border-primary ring-2 ring-primary/15'
            : 'border-border hover:border-foreground/30'
        } ${buttonClassName}`}
      >
        <span className="truncate">{selected?.label ?? value}</span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 transition-transform duration-200 ease-out ${
            open ? 'rotate-180 text-primary' : 'rotate-0 text-muted-foreground'
          }`}
          aria-hidden="true"
        />
      </button>

      {open ? (
        <ul
          role="listbox"
          aria-label={ariaLabel}
          className="absolute right-0 z-40 mt-1.5 max-h-64 w-full min-w-[180px] overflow-y-auto rounded-[6px] border border-border bg-surface p-1 shadow-md"
        >
          {options.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <li key={opt.value} role="option" aria-selected={isSelected}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`flex min-h-9 w-full cursor-pointer items-center justify-between gap-2 rounded-[4px] px-2.5 text-left text-xs transition-colors ${
                    isSelected
                      ? 'bg-surface-subtle font-semibold text-primary'
                      : 'text-foreground hover:bg-surface-subtle'
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  {isSelected ? (
                    <Check className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
