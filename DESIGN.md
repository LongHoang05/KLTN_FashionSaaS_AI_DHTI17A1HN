---
name: kltn-fashion-saas-ai
version: 1.0.0
colors:
  primary: "#1B365D"
  primary-foreground: "#FFFFFF"
  accent: "#0F766E"
  accent-foreground: "#FFFFFF"
  surface: "#FFFFFF"
  surface-subtle: "#F8FAFC"
  foreground: "#0F172A"
  muted-foreground: "#475569"
  border: "#E2E8F0"
  danger: "#B91C1C"
  warning: "#B45309"
  success: "#15803D"
  urban-basic-primary: "#1B365D"
  urban-basic-accent: "#0F766E"
  urban-basic-surface: "#FFFFFF"
  street-vibe-primary: "#18181B"
  street-vibe-accent: "#B91C1C"
  street-vibe-surface: "#111827"
typography:
  heading:
    fontFamily: "Inter, Be Vietnam Pro, system-ui, sans-serif"
    fontSize: "24px"
    fontWeight: 600
    lineHeight: "1.3"
  heading-street:
    fontFamily: "Space Grotesk, Inter, system-ui, sans-serif"
    fontSize: "24px"
    fontWeight: 700
    lineHeight: "1.25"
  body:
    fontFamily: "Inter, Be Vietnam Pro, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: "1.6"
  mono:
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "13px"
    fontWeight: 500
    lineHeight: "1.5"
spacing:
  unit: "4px"
  touch-target-min: "44px"
  container-max: "1280px"
rounded:
  sm: "6px"
  md: "8px"
  lg: "12px"
  full: "9999px"
---

# Design System — Fashion SaaS Multi-Tenant + Self-Hosted AI

## Overview

Một codebase duy nhất (`Next.js 15 App Router` + `Tailwind CSS v4` CSS-first + `shadcn/ui`) phục vụ 03 cổng giao diện trên responsive web (`375px–1440px`, không làm Native App), tách biệt rõ hai lớp giao diện:

1. **Giao diện cố định (`SCR-01, SCR-02, SCR-11..SCR-20`):** Landing nền tảng, Đăng ký mở shop, Đăng nhập, Merchant Dashboard và Super Admin Portal. Dùng bảng token cố định ở `:root` (`#1B365D` Navy, `#0F766E` Teal, nền `#FFFFFF` / `#F8FAFC`) để đảm bảo tính chuyên nghiệp, rõ số liệu và dễ quét nhanh.
2. **Giao diện Storefront động theo `tenants.theme_config` JSONB (`SCR-03..SCR-10`):** Ghi đè semantic CSS variables tại `apps/web/src/app/s/[slug]/layout.tsx` qua thuộc tính `data-theme` hoặc inline CSS vars, hỗ trợ sẵn 02 preset mẫu từ `BA-DOC-06` (Bảng 1.2):
   - **Urban Basic (`urban-basic`):** Công sở tối giản, nền sáng (`#1B365D` / `#0F766E` / `#FFFFFF`), font `Inter / Be Vietnam Pro`.
   - **Street Vibe (`street-vibe`):** Thời trang đường phố cá tính, nền tối (`#18181B` / `#B91C1C` / `#111827`), font `Space Grotesk / Inter`.

## Colors

BẮT BUỘC dùng semantic token khai báo trong `apps/web/src/app/globals.css` (`@theme inline`).

| Semantic Token | Class Tailwind v4 | Platform / Urban Basic | Street Vibe | Vai trò UI |
| :--- | :--- | :--- | :--- | :--- |
| `--color-primary` | `bg-primary`, `text-primary` | `#1B365D` | `#18181B` | Header, nút CTA chính duy nhất, nhãn giá |
| `--color-primary-foreground` | `text-primary-foreground` | `#FFFFFF` | `#FFFFFF` | Chữ/icon trên nền `primary` |
| `--color-accent` | `bg-accent`, `text-accent` | `#0F766E` | `#B91C1C` | Badge AR Ready, nút AI Stylist, link nhấn |
| `--color-surface` | `bg-surface` | `#FFFFFF` | `#111827` | Nền trang chính và card sản phẩm |
| `--color-surface-subtle` | `bg-surface-subtle` | `#F8FAFC` | `#1F2937` | Nền bảng, thanh lọc, khu vực phụ |
| `--color-foreground` | `text-foreground` | `#0F172A` | `#F9FAFB` | Văn bản chính (tương phản WCAG >= 4.5:1) |
| `--color-muted-foreground` | `text-muted-foreground` | `#475569` | `#D1D5DB` | Nhãn phụ, chú thích, timestamp |
| `--color-border` | `border-border` | `#E2E8F0` | `#374151` | Đường viền mảnh 1px cho card/input/bảng |
| `--color-danger` | `text-danger`, `bg-danger` | `#B91C1C` | `#B91C1C` | Lỗi form, quota 100%, trạng thái `PARTIAL_MISMATCH` |
| `--color-warning` | `text-warning`, `bg-warning` | `#B45309` | `#B45309` | Cảnh báo quota >= 80%, viền thiếu sáng AR |
| `--color-success` | `text-success`, `bg-success` | `#15803D` | `#15803D` | Thanh toán SePay `PAID`, trạng thái `SYNCED`/`READY` |

## Typography

- **Cài đặt font tiếng Việt đầy đủ dấu:**
  - Platform & Urban Basic: `Inter`, `Be Vietnam Pro`, `system-ui`, `sans-serif`.
  - Street Vibe (tiêu đề Storefront): `Space Grotesk`, `Inter`, `system-ui`, `sans-serif`.
  - Mã SKU, mã đơn (`UB-202612-001`), nội dung chuyển khoản VietQR, log AI: font monospace (`font-mono`).
- **Thang chữ chuẩn:**
  - Tiêu đề trang (`h1`): `24px–30px` (`text-2xl` / `text-3xl`), `font-semibold`, `tracking-tight`.
  - Tiêu đề khối (`h2`): `18px–20px` (`text-lg` / `text-xl`), `font-semibold`.
  - Thân văn bản & bảng dữ liệu: `14px–16px` (`text-sm` / `text-base`), `leading-relaxed`.
  - Nhãn badge, metadata, disclaimer AI: `12px` (`text-xs`), đảm bảo tương phản >= 4.5:1.
- **Định dạng số:** Giá tiền VND dùng `tabular-nums` (ví dụ `389.000 ₫`) để căn thẳng cột trong giỏ hàng và bảng Dashboard.

## Layout

Tuân thủ 04 mốc responsive từ `BA-DOC-06` (Bảng 4.4) trên dải `375px–1440px`:

- **Mobile (`375px–639px`):** Lưới sản phẩm `2 cột` (`SCR-03`, `SCR-04`); Bottom Navigation 4 mục + Header gọn; AI Stylist mở Drawer toàn màn hình; AR Overlay dùng camera dọc + Bottom Sheet; PDP có thanh Sticky CTA ở đáy.
- **Tablet (`640px–1023px`):** Lưới sản phẩm `3 cột`; Filter dạng Drawer; Dashboard thu gọn Sidebar thành Hamburger menu; biểu đồ K-Means xếp 1 cột.
- **Laptop (`1024px–1279px`):** Lưới `3–4 cột`; Sidebar cố định bên trái ở Dashboard; AR Overlay chia `70%` khung video / `30%` bảng ước lượng size.
- **Desktop (`>= 1280px`, `max-w-7xl` = `1280px`):** Lưới sản phẩm `4 cột`; Full Navigation; AI Stylist Drawer rộng `400px` neo cạnh phải mà không phá bố cục trang hiện tại.
- **Nhịp khoảng cách:** Bội số `4px` (`gap-4`, `p-4`, `p-6`, `space-y-6`); tránh nhồi nhét bảng số liệu trên màn hẹp (bọc `overflow-x-auto`).

## Elevation & Depth

- **Thiết kế phẳng, sạch (Editorial Commerce):** Ưu tiên tách lớp bằng màu nền `bg-surface` vs `bg-surface-subtle` và viền `1px solid var(--color-border)` thay vì đổ bóng dày.
- **Mức độ nâng lớp giới hạn 3 cấp:**
  - `Level 0 (Flat)`: Card sản phẩm, thẻ KPI, bảng dữ liệu — dùng `border border-border`, không dùng `shadow-lg` / `shadow-xl`.
  - `Level 1 (Subtle)`: Sticky header, Bottom Nav mobile, thanh Sticky CTA — `border-b`/`border-t` kèm `shadow-xs` nhẹ.
  - `Level 2 (Overlay)`: Modal Consent 2, AI Stylist Drawer (`SCR-07`), Popup đổi size, Dropdown — `shadow-md` + backdrop mờ nhẹ.

## Shapes

- **Nút bấm & Input:** `rounded-md` (`8px`), chiều cao tối thiểu `44px` (`min-h-11`) trên mobile để đạt vùng chạm A11Y `>= 44×44px`.
- **Card sản phẩm, KPI & Khối nội dung:** `rounded-lg` (`12px`), tỉ lệ ảnh sản phẩm đồng nhất `aspect-[3/4]` (`object-cover`).
- **Badge trạng thái & Pill lọc:** `rounded-full` (`9999px`) cho nhãn nhỏ (`AR Ready`, `PAID`, `SYNCED`, `Conversion Gap`).

## Components

1. **Mỗi màn hình chỉ có TỐI ĐA 01 CTA chính** dùng `bg-primary text-primary-foreground`; các nút phụ dùng `variant="outline"` hoặc `variant="ghost"`.
2. **Thẻ sản phẩm (`ProductCard`):** Ảnh `aspect-[3/4]`, tên tối đa 2 dòng, giá `tabular-nums`, badge `AR` CHỈ hiện khi `is_tryon_ready = true` VÀ `garment_category = TOP`.
3. **03 Thành phần Consent AI (`components/consent/`):** Không bao giờ tích chọn sẵn (`checked={false}` mặc định). Giữ nguyên văn câu chữ tiếng Việt từ `docs/ai-context/PRODUCT_AND_SCREENS.md`.
4. **Thành phần AI có nhãn minh bạch (`SCR-07`, `SCR-09`, `SCR-10`, `SCR-12`):**
   - Ảnh kết quả `FASHN VTON v1.5` bắt buộc kèm nhãn *"Ảnh mô phỏng tạo bởi AI"*, thanh kéo Before/After và nút `[Xóa ảnh ngay]`.
   - Khung chat `AI Stylist` hiển thị badge tool đang gọi, trích dẫn tên file PDF + số trang, và chỉ thêm giỏ sau nút xác nhận của khách.
5. **Bắt buộc đủ 04 trạng thái UX trên mọi màn hình `SCR-01..SCR-20`:**
   - **Empty:** Thông điệp rõ + gợi ý hành động cụ thể (không để trang trắng).
   - **Loading / SSE:** Skeleton đúng khung lưới, streaming token hoặc stepper SSE (`VALIDATING -> QUEUED -> PROCESSING`) kèm heartbeat.
   - **Error / Fallback:** Thông báo tiếng Việt rõ mã lỗi + phương án dự phòng (`tsvector` khi AI bận, polling 3s khi SSE rớt, gợi ý AR khi VTON OOM/hết quota).
   - **Auth & Quota Guard:** Điều hướng mượt sang `SCR-02` (kèm gộp giỏ) cho Guest, chặn `403` đúng RBAC, hiển thị thanh cảnh báo quota vàng `>= 80%` / đỏ `100%`.

## Do's and Don'ts

### Do
- Dùng semantic token (`bg-primary`, `text-accent`, `bg-surface`, `text-foreground`, `border-border`) để 01 component chạy đúng cho cả `urban-basic` (sáng) và `street-vibe` (tối).
- Bảo đảm độ tương phản chữ `>= 4.5:1` (WCAG 2.1 AA), hỗ trợ bàn phím `Tab`/`Enter`/`Esc` cho modal/drawer và thuộc tính `alt` đầy đủ cho ảnh sản phẩm.
- Giữ kích thước vùng chạm tối thiểu `44×44px` trên mobile (`375px`) cho mọi nút bấm, chọn size, nút đóng modal và mục điều hướng.
- Kiểm tra đủ 04 trạng thái UX và 03 Consent AI trên cả `urban-basic` lẫn `street-vibe` trước khi mở PR.

### Don't
- **CẤM** hardcode các màu Tailwind mặc định như `indigo-*`, `purple-*`, `blue-*`, `slate-*` cho thành phần thương hiệu, nút CTA hoặc nền Storefront.
- **CẤM** dùng gradient sặc sỡ hoặc drop-shadow quá tay (`shadow-xl`, `shadow-2xl`, glow neon) trên card sản phẩm và thẻ KPI.
- **CẤM** đặt quá 01 nút CTA chính tranh giành sự chú ý trên cùng một màn hình/khối hành động.
- **CẤM** tạo `tailwind.config.js` / `tailwind.config.ts` kiểu Tailwind v3; mọi khai báo token phải nằm trong `@theme inline` tại `apps/web/src/app/globals.css`.
- **CẤM** tích chọn sẵn checkbox/toggle ở bất kỳ Consent AI nào hoặc ẩn nhãn *"Ảnh mô phỏng tạo bởi AI"*.
