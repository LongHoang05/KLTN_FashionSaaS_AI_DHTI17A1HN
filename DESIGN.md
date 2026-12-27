---
name: kltn-fashion-saas-ai
version: 2.0.0
colors:
  primary: "#18181B"
  primary-foreground: "#FFFFFF"
  accent: "#0F766E"
  accent-foreground: "#FFFFFF"
  surface: "#FFFFFF"
  surface-subtle: "#F8FAFC"
  foreground: "#18181B"
  muted-foreground: "#52525B"
  border: "#E2E8F0"
  danger: "#B91C1C"
  warning: "#B45309"
  success: "#15803D"
typography:
  heading:
    fontFamily: "Be Vietnam Pro, Inter, system-ui, sans-serif"
    fontSize: "24px"
    fontWeight: 600
    lineHeight: "1.3"
  body:
    fontFamily: "Be Vietnam Pro, Inter, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: "1.6"
  mono:
    fontFamily: "JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "13px"
    fontWeight: 500
    lineHeight: "1.5"
spacing:
  unit: "4px"
  touch-target-min: "44px"
  container-max: "1280px"
rounded:
  sm: "4px"
  md: "6px"
  lg: "8px"
  full: "9999px"
---

# Design System — Fashion SaaS Multi-Tenant + Self-Hosted AI

## Overview

Một codebase duy nhất (`Next.js 15 App Router` + `Tailwind CSS v4` CSS-first + `shadcn/ui`) phục vụ toàn bộ nền tảng trên responsive web (`375px–1440px`, không làm Native App) dựa trên **01 base theme mặc định trung tính, tối giản kiểu minimalist editorial** (COS / Uniqlo / Muji):

1. **Base Theme mặc định thống nhất (`:root`):** Nền trắng `#FFFFFF`, bề mặt phụ `#F8FAFC`, chữ và màu chủ đạo `#18181B`, màu nhấn `#0F766E` dùng tiết chế cho các điểm nhấn **AI / AR**. Không chia cứng 2 theme mẫu tách biệt theo ngành hàng hay phong cách trong code.
2. **Tùy biến động theo từng Tenant qua `tenants.theme_config` JSONB:** Hệ thống giữ nguyên cơ chế semantic CSS variables (`--brand-*` ánh xạ sang `--color-primary`, `--color-accent`, `--color-surface` trong `apps/web/src/app/globals.css`). **Tenant Admin** có thể vào `SCR-14 (/dashboard/settings)` để tự đổi màu chủ đạo, màu nhấn, logo, banner và chế độ sáng/tối bất kỳ lúc nào mà không cần sửa mã nguồn.
3. **Phạm vi thời trang đa ngành hàng:** Hỗ trợ 05 nhóm danh mục (**Áo**, **Quần & Váy**, **Giày dép**, **Túi xách**, **Trang sức & Đồng hồ**) với quy tắc hiển thị nút thử đồ ảo gắn trực tiếp vào cờ `supports_tryon`.

## Colors

BẮT BUỘC dùng semantic token khai báo trong `apps/web/src/app/globals.css` (`@theme inline`) để mọi component tự động ăn màu tùy chỉnh từ `tenants.theme_config`.

| Semantic Token | Biến nguồn (`:root` / override) | Class Tailwind v4 | Mặc định (Base Neutral) | Vai trò UI |
| :--- | :--- | :--- | :--- | :--- |
| `--color-primary` | `--brand-primary` | `bg-primary`, `text-primary` | `#18181B` | Nút CTA chính duy nhất, wordmark, nhãn trọng tâm |
| `--color-primary-foreground` | `--brand-primary-foreground` | `text-primary-foreground` | `#FFFFFF` | Chữ/icon trên nền `primary` |
| `--color-accent` | `--brand-accent` | `bg-accent`, `text-accent` | `#0F766E` | Dùng tiết chế cho badge `AR`, nút `AI Stylist`, điểm nhấn AI |
| `--color-accent-foreground` | `--brand-accent-foreground` | `text-accent-foreground` | `#FFFFFF` | Chữ/icon trên nền `accent` |
| `--color-surface` | `--brand-surface` | `bg-surface` | `#FFFFFF` | Nền trang chính, thanh điều hướng, thẻ sản phẩm |
| `--color-surface-subtle` | `--brand-surface-subtle` | `bg-surface-subtle` | `#F8FAFC` | Nền khung ảnh studio, khối AI Stylist, thanh lọc, bảng |
| `--color-foreground` | `--brand-foreground` | `text-foreground` | `#18181B` | Văn bản chính (độ tương phản WCAG >= 4.5:1) |
| `--color-muted-foreground` | `--brand-muted-foreground` | `text-muted-foreground` | `#52525B` | Nhãn phụ, mô tả ngắn, metadata, timestamp |
| `--color-border` | `--brand-border` | `border-border` | `#E2E8F0` | Đường viền mảnh `1px` cho thanh điều hướng, input, bảng |
| `--color-danger` | `--brand-danger` | `text-danger`, `bg-danger` | `#B91C1C` | Lỗi form, quota 100%, trạng thái `PARTIAL_MISMATCH` |
| `--color-warning` | `--brand-warning` | `text-warning`, `bg-warning` | `#B45309` | Cảnh báo quota >= 80%, cảnh báo ánh sáng AR |
| `--color-success` | `--brand-success` | `text-success`, `bg-success` | `#15803D` | Thanh toán SePay `PAID`, trạng thái `SYNCED`/`READY` |

## Typography

- **Bộ font tiếng Việt đầy đủ dấu (`next/font/google`):**
  - Giao diện chính: `Be Vietnam Pro`, `Inter`, `system-ui`, `sans-serif`.
  - Mã SKU, mã đơn (`UB-202612-001`), đường dẫn tenant, nội dung chuyển khoản VietQR, log AI: `JetBrains Mono` (`font-mono`).
- **Thang chữ editorial:**
  - Tiêu đề Hero (`SCR-03`): `44px–56px`, `font-semibold`, `tracking-[-0.02em]`, `leading-[1.08]`.
  - Tiêu đề trang / section (`h1`, `h2`): `24px–30px`, `font-semibold`, `tracking-[-0.015em]`.
  - Tên sản phẩm & nội dung chính: `14px` (`text-sm`), `leading-relaxed`.
  - Giá tiền VND: `14px` `font-semibold` kèm `tabular-nums` (ví dụ `389.000đ`) để căn thẳng cột.
  - Nhãn badge `AR`, metadata, disclaimer AI: `11px–12px`, tương phản `>= 4.5:1`.

## Layout

Tuân thủ 04 mốc responsive trên dải `375px–1440px` (`max-w-[1280px]` / lưới 12 cột trên Desktop):

- **Mobile (`375px–639px`):** Lưới sản phẩm `2 cột`; Header gọn + menu danh mục cuộn ngang; AI Stylist mở Drawer toàn màn hình; PDP có thanh Sticky CTA ở đáy.
- **Tablet (`640px–1023px`):** Lưới sản phẩm `3 cột`; Filter dạng Drawer; Dashboard thu gọn Sidebar thành Hamburger menu.
- **Laptop (`1024px–1279px`):** Lưới `3–4 cột`; Sidebar cố định bên trái ở Dashboard; AR Overlay chia `70%` khung video / `30%` bảng ước lượng size.
- **Desktop (`>= 1280px`, `max-w-[1280px]`):** Lưới sản phẩm `4 cột` (`gap-6` = `24px`); Full Navigation đủ 05 danh mục (**Áo**, **Quần & Váy**, **Giày dép**, **Túi xách**, **Trang sức & Đồng hồ**); AI Stylist Drawer rộng `400px` neo cạnh phải.

## Elevation & Depth

- **Thiết kế phẳng, tối giản (Minimalist Editorial):** Tách lớp bằng khoảng trắng, nền `bg-surface` vs `bg-surface-subtle` và đường kẻ `1px` `border-border` thay vì đổ bóng dày.
- **Giới hạn 3 cấp nâng lớp:**
  - `Level 0 (Flat)`: Ảnh sản phẩm `3:4` không viền nặng, không bóng; thẻ KPI và bảng Dashboard dùng `border border-border`.
  - `Level 1 (Subtle)`: Sticky Navbar `64px` (`border-b border-border`), thanh Sticky CTA mobile.
  - `Level 2 (Overlay)`: Consent 1 Banner, Modal Consent 2, AI Stylist Drawer (`SCR-07`), Dropdown — `shadow-md` nhẹ + viền `1px`.

## Shapes

- **Bo góc tiết chế (`4px–8px`):**
  - Badge `AR` / nhãn nhỏ: `rounded-[4px]`.
  - Nút bấm, Input, Ảnh sản phẩm `3:4`, FAB `AI Stylist`: `rounded-[6px]`, vùng chạm tối thiểu `44×44px` (`min-h-11`).
  - Khối nội dung lớn (Banner AI Stylist, Consent Banner, Modal): `rounded-[8px]`.
- **Ảnh sản phẩm:** Đồng nhất tỷ lệ `aspect-[3/4]` (`object-cover`) trên nền studio trung tính cho cả quần áo lẫn giày dép, túi xách, đồng hồ, trang sức.

## Components

1. **Mỗi màn hình chỉ có TỐI ĐA 01 CTA chính** dùng `bg-primary text-primary-foreground`; các hành động phụ dùng `border` hoặc text link gạch chân gọn.
2. **Thẻ sản phẩm (`ProductCard`) & Quy tắc cờ `supports_tryon`:**
   - **Quần áo (`supports_tryon = true`):** Hiển thị badge `AR` (`bg-accent`, `#0F766E`) góc trên trái khi `is_tryon_ready = true` và hiển thị nút **Thử đồ AR / AI Try-On (`FASHN VTON v1.5`)** trên PDP (`SCR-05`).
   - **Giày dép, Túi xách, Đồng hồ, Vòng tay, Dây chuyền (`supports_tryon = false`):** Vẫn bán, lọc, tìm kiếm kép (`FashionCLIP`) và xuất hiện trong gợi ý phối đồ của **AI Stylist**, nhưng **ẨN HOÀN TOÀN** badge `AR` và mọi nút thử đồ ảo (giới hạn có chủ đích của model `FASHN VTON v1.5`).
3. **03 Thành phần Consent AI (`components/consent/`):** Không bao giờ tích chọn sẵn (`checked={false}`). Giữ nguyên văn nội dung tiếng Việt từ `docs/ai-context/PRODUCT_AND_SCREENS.md`.
4. **Thành phần AI có nhãn minh bạch (`SCR-07`, `SCR-09`, `SCR-10`, `SCR-12`):**
   - Ảnh kết quả `FASHN VTON v1.5` bắt buộc kèm nhãn *"Ảnh mô phỏng tạo bởi AI"*, thanh kéo Before/After và nút `[Xóa ảnh ngay]`.
   - Khung chat `AI Stylist` gợi ý trọn bộ phối (cả quần áo lẫn giày/túi/đồng hồ/trang sức), trích dẫn tên file PDF + số trang, và chỉ thêm giỏ sau khi khách bấm nút xác nhận.
5. **Bắt buộc đủ 04 trạng thái UX trên mọi màn hình:** Empty, Loading/SSE, Error/Fallback và Auth/Quota Guard.

## Do's and Don'ts

### Do
- Dùng duy nhất semantic tokens (`bg-primary`, `text-accent`, `bg-surface`, `text-foreground`, `border-border`) để mọi cửa hàng kế thừa base theme trung tính và ghi đè mượt khi Tenant Admin đổi `theme_config` tại `SCR-14`.
- Giữ tỷ lệ sản phẩm mẫu khoảng `70–80%` quần áo (`supports_tryon = true`) và `20–30%` giày dép, túi xách, đồng hồ, vòng tay, dây chuyền (`supports_tryon = false`).
- Đảm bảo độ tương phản WCAG `>= 4.5:1`, vùng chạm mobile `>= 44×44px` và điều hướng bàn phím đầy đủ (`Tab`/`Enter`/`Esc`).

### Don't
- **CẤM** chia cứng các theme theo từng shop cụ thể trong CSS toàn cục (`[data-theme="urban-basic"]`, `[data-theme="street-vibe"]`); mọi tùy biến theo tenant phải đi qua `theme_config` JSONB.
- **CẤM** hiển thị badge `AR` hoặc nút thử đồ AI cho sản phẩm `supports_tryon = false` (giày dép, túi xách, đồng hồ, vòng tay, dây chuyền).
- **CẤM** dùng gradient sặc sỡ, bóng đậm (`shadow-lg`/`shadow-xl`), bo góc quá tròn trên card, hoặc màu Tailwind mặc định (`indigo-*`, `purple-*`, `blue-*`).
- **CẤM** tạo `tailwind.config.js` / `tailwind.config.ts` kiểu Tailwind v3.
