import { cn } from '@/lib/utils';

export interface ProductArtworkProps {
  name: string;
  garmentCategory: 'TOP' | 'BOTTOM' | 'ONE_PIECE' | 'OTHER';
  colorHex?: string | null;
  subCategory?: string;
  className?: string;
}

/**
 * Clean editorial garment silhouette rendered with semantic theme tokens & the product's
 * real colorHex so product cards and PDP galleries stay crisp before object storage uploads.
 */
export function ProductArtwork({
  name,
  garmentCategory,
  colorHex,
  subCategory,
  className,
}: ProductArtworkProps) {
  const fillHex = colorHex && /^#[0-9a-fA-F]{6}$/.test(colorHex) ? colorHex : '#D6C4A8';
  const isHoodie = subCategory === 'hoodie';

  return (
    <div
      role="img"
      aria-label={name}
      className={cn(
        'relative flex h-full w-full items-center justify-center overflow-hidden bg-surface-subtle p-6',
        className,
      )}
    >
      <svg
        viewBox="0 0 200 240"
        className="h-full w-full max-h-[82%] max-w-[82%] drop-shadow-xs"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {garmentCategory === 'BOTTOM' ? (
          <g>
            <path
              d="M52 28 H148 L158 214 H114 L100 108 L86 214 H42 L52 28 Z"
              fill={fillHex}
              stroke="currentColor"
              strokeOpacity="0.35"
              strokeWidth="3"
              strokeLinejoin="round"
            />
            <line
              x1="52"
              y1="48"
              x2="148"
              y2="48"
              stroke="currentColor"
              strokeOpacity="0.25"
              strokeWidth="2.5"
            />
            <line
              x1="100"
              y1="28"
              x2="100"
              y2="78"
              stroke="currentColor"
              strokeOpacity="0.25"
              strokeWidth="2"
            />
          </g>
        ) : isHoodie ? (
          <g>
            <path
              d="M66 44 C72 22 128 22 134 44 L176 74 L162 114 L144 102 L144 212 H56 L56 102 L38 114 L24 74 L66 44 Z"
              fill={fillHex}
              stroke="currentColor"
              strokeOpacity="0.35"
              strokeWidth="3"
              strokeLinejoin="round"
            />
            <path
              d="M74 44 C84 62 116 62 126 44"
              stroke="currentColor"
              strokeOpacity="0.3"
              strokeWidth="2.5"
            />
            <rect
              x="72"
              y="144"
              width="56"
              height="36"
              rx="8"
              stroke="currentColor"
              strokeOpacity="0.28"
              strokeWidth="2.5"
            />
          </g>
        ) : (
          <g>
            <path
              d="M72 34 L100 50 L128 34 L174 68 L158 108 L140 98 L140 212 H60 L60 98 L42 108 L26 68 L72 34 Z"
              fill={fillHex}
              stroke="currentColor"
              strokeOpacity="0.35"
              strokeWidth="3"
              strokeLinejoin="round"
            />
            <line
              x1="100"
              y1="50"
              x2="100"
              y2="212"
              stroke="currentColor"
              strokeOpacity="0.25"
              strokeWidth="2"
            />
            <circle cx="100" cy="84" r="2.5" fill="currentColor" fillOpacity="0.35" />
            <circle cx="100" cy="116" r="2.5" fill="currentColor" fillOpacity="0.35" />
            <circle cx="100" cy="148" r="2.5" fill="currentColor" fillOpacity="0.35" />
          </g>
        )}
      </svg>
    </div>
  );
}
