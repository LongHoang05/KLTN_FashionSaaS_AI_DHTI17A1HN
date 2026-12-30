import { merchantFetch } from './dashboard-api';

export interface UploadedImageAnalysis {
  url: string;
  fileSizeKb: number;
  laplacianScore: number;
  brightnessYv: number;
  poseOk: boolean;
}

export const PRESET_COLORS: Array<{ name: string; hex: string }> = [
  { name: 'Trắng', hex: '#F8FAFC' },
  { name: 'Đen', hex: '#18181B' },
  { name: 'Be', hex: '#D6C4A8' },
  { name: 'Navy', hex: '#1E3A5F' },
  { name: 'Xám', hex: '#94A3B8' },
  { name: 'Nâu', hex: '#78350F' },
];

export const PRESET_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'FS'] as const;

export type GarmentCategoryKey = 'TOP' | 'BOTTOM' | 'ONE_PIECE' | 'OTHER';

export const GARMENT_GROUP_OPTIONS: Array<{
  value: GarmentCategoryKey;
  label: string;
  hint: string;
  supportsTryon: boolean;
}> = [
  { value: 'TOP', label: 'Áo', hint: 'Thân trên', supportsTryon: true },
  { value: 'BOTTOM', label: 'Quần / Chân váy', hint: 'Thân dưới', supportsTryon: true },
  { value: 'ONE_PIECE', label: 'Đầm / Set bộ', hint: 'Nguyên người', supportsTryon: true },
  { value: 'OTHER', label: 'Phụ kiện', hint: 'Giày, túi, mũ, đồng hồ', supportsTryon: false },
];

function normalizeViText(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function matchGarmentFromText(normalized: string): GarmentCategoryKey | null {
  if (!normalized) return null;

  // 1. One-piece outfits
  if (
    /\b(dam|vay lien|jumpsuit|set bo|set do|ao dai|yem|dress|romper|bodysuit)\b/.test(normalized)
  ) {
    return 'ONE_PIECE';
  }

  // 2. Bottoms (checked before generic "tui" so "quan cargo tui hop" stays BOTTOM)
  if (
    /\b(quan|chan vay|vay ngan|vay midi|vay dai|short|jeans|jean|cargo|jogger|legging|trouser|pants|skirt)\b/.test(
      normalized,
    )
  ) {
    return 'BOTTOM';
  }

  // 3. Accessories & footwear (no body try-on)
  const withoutPocketPhrase = normalized.replace(/\btui hop\b/g, '');
  if (
    /\b(giay|dep|sandal|sneaker|boot|lofer|loafer|tui|balo|vi da|clutch|tote|mu|non|dong ho|kinh|trang suc|vong|day chuyen|khuyen tai|bong tai|nhan|that lung|day nit|tat|vo|khan|ca vat|phu kien|watch|bag|shoe|hat|cap|belt)\b/.test(
      withoutPocketPhrase,
    )
  ) {
    return 'OTHER';
  }

  // 4. Tops
  if (
    /\b(ao|so mi|polo|thun|phong|hoodie|sweater|khoac|jacket|blazer|vest|cardigan|gile|croptop|tank|shirt|tee|coat)\b/.test(
      normalized,
    )
  ) {
    return 'TOP';
  }

  return null;
}

export function inferGarmentCategory(
  productName: string,
  categoryName?: string,
): { category: GarmentCategoryKey; matched: boolean } {
  const fromName = matchGarmentFromText(normalizeViText(productName));
  if (fromName) return { category: fromName, matched: true };

  const fromCategory = categoryName ? matchGarmentFromText(normalizeViText(categoryName)) : null;
  if (fromCategory) return { category: fromCategory, matched: true };

  return { category: 'TOP', matched: false };
}

function toAsciiUpperTokens(raw: string): string[] {
  return raw
    .replace(/[đĐ]/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9\s]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

export function deriveShopPrefix(tenantSlug: string): string {
  const parts = tenantSlug
    .split('-')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0]}${parts[1]![0]}`.toUpperCase();
  }
  return (tenantSlug.replace(/[^a-z0-9]/gi, '').slice(0, 2) || 'SP').toUpperCase();
}

export function generateFashionSku(
  tenantSlug: string,
  productName: string,
  colorName: string,
  size: string,
): string {
  const prefix = deriveShopPrefix(tenantSlug);
  const nameTokens = toAsciiUpperTokens(productName);
  const prodCode =
    nameTokens.length >= 2
      ? nameTokens
          .slice(0, 4)
          .map((t) => t[0])
          .join('')
      : (nameTokens[0] ?? 'SP').slice(0, 4);
  const colorCode = (toAsciiUpperTokens(colorName).join('') || 'STD').slice(0, 8);
  const sizeCode = (toAsciiUpperTokens(size).join('') || 'FS').slice(0, 8);
  return `${prefix}-${prodCode}-${colorCode}-${sizeCode}`;
}

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Không thể đọc file ảnh. Hãy chọn ảnh JPG, PNG hoặc WebP hợp lệ.'));
    };
    img.src = objectUrl;
  });
}

function analyzeCanvasQuality(img: HTMLImageElement): {
  laplacianScore: number;
  brightnessYv: number;
  poseOk: boolean;
} {
  const sampleMax = 280;
  const scale = Math.min(1, sampleMax / Math.max(img.naturalWidth, img.naturalHeight, 1));
  const w = Math.max(16, Math.round(img.naturalWidth * scale));
  const h = Math.max(16, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { laplacianScore: 120, brightnessYv: 145, poseOk: true };
  }

  ctx.drawImage(img, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);
  const gray = new Float32Array(w * h);

  let ySum = 0;
  for (let i = 0; i < w * h; i += 1) {
    const offset = i * 4;
    const lum = 0.299 * data[offset]! + 0.587 * data[offset + 1]! + 0.114 * data[offset + 2]!;
    gray[i] = lum;
    ySum += lum;
  }
  const brightnessYv = Number((ySum / (w * h)).toFixed(1));

  // Discrete 3x3 Laplacian variance for sharpness estimation (T_blur >= 80)
  let lapSum = 0;
  let lapSqSum = 0;
  let count = 0;
  for (let y = 1; y < h - 1; y += 1) {
    for (let x = 1; x < w - 1; x += 1) {
      const idx = y * w + x;
      const lap =
        gray[idx - w]! +
        gray[idx + w]! +
        gray[idx - 1]! +
        gray[idx + 1]! -
        4 * gray[idx]!;
      lapSum += lap;
      lapSqSum += lap * lap;
      count += 1;
    }
  }
  const meanLap = count > 0 ? lapSum / count : 0;
  const variance = count > 0 ? lapSqSum / count - meanLap * meanLap : 0;
  const laplacianScore = Number(Math.max(0, variance).toFixed(1));

  const ratio = img.naturalWidth / Math.max(1, img.naturalHeight);
  const poseOk = img.naturalWidth >= 200 && img.naturalHeight >= 200 && ratio >= 0.35 && ratio <= 2.4;

  return { laplacianScore, brightnessYv, poseOk };
}

function compressImageToDataUrl(img: HTMLImageElement, maxSide = 1000): string {
  const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight, 1));
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Trình duyệt không hỗ trợ xử lý ảnh Canvas.');
  }
  ctx.drawImage(img, 0, 0, w, h);

  const webp = canvas.toDataURL('image/webp', 0.84);
  if (webp.startsWith('data:image/webp') && webp.length < 1_800_000) {
    return webp;
  }
  return canvas.toDataURL('image/jpeg', 0.84);
}

export async function processAndUploadImageFile(
  file: File,
  auth: { tenantId: string; accessToken?: string | null },
): Promise<UploadedImageAnalysis> {
  if (!/^image\/(jpeg|jpg|png|webp)$/i.test(file.type)) {
    throw new Error('Chỉ hỗ trợ ảnh định dạng JPG, PNG hoặc WebP.');
  }

  const img = await loadImageFromFile(file);
  const metrics = analyzeCanvasQuality(img);
  const dataUrl = compressImageToDataUrl(img);

  const uploaded = await merchantFetch<{
    url: string;
    fileName: string;
    mimeType: string;
    fileSizeKb: number;
  }>('/merchant/media/upload', {
    tenantId: auth.tenantId,
    accessToken: auth.accessToken,
    method: 'POST',
    body: {
      dataUrl,
      fileName: file.name,
    },
  });

  return {
    url: uploaded.url,
    fileSizeKb: uploaded.fileSizeKb,
    ...metrics,
  };
}
