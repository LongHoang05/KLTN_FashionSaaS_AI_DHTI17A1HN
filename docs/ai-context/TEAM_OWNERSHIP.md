# Phân Công Sở Hữu Theo 03 Cổng Độc Lập (Full-Stack + 1 Cụm AI / Người)

Chốt theo mô hình **3 Cổng Độc Lập** (tách tuyệt đối 3 thư mục giao diện `/`, `/super-admin/*` — `/dashboard/*` — `/s/[slug]/*` và tách biệt hoàn toàn Backend + AI/Worker để 3 thành viên code song song **0 xung đột**).

## 1. Bảng Cân Bằng 03 Thành Viên (~33,3%/người)

| Thành viên (GitHub) | **Cổng giao diện phụ trách trọn gói** | Màn hình (`SCR`) | Backend API (`apps/api/src/`) | **Cụm AI & Hạ tầng đi kèm** | Thực nghiệm | Nhánh Git |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Nguyễn Hoàng Long** (`@LongHoang05`) | **Cổng 1 — Platform SaaS & Super Admin** (Quản lý toàn bộ các shop) | **`/`**, **`SCR-01`**, **`SCR-02`**, **`SCR-18`**, **`SCR-19`**, **`SCR-20`** *(6 màn)* | `auth/`, `tenants/`, `platform/`, `payments/` (VietQR SVG-first + SePay HMAC SSE), `common/`, `health/` + `infra/`, `.github/` | **`apps/vton-worker/`** (`FASHN VTON v1.5`, hàng đợi Redis `vton:jobs`, hoàn quota OOM/timeout `90s`, ghi log VRAM/GPU lên `SCR-18/20`) | RLS Isolation (`003_rls`), SePay & **`ABL-03`** (phần VTON GPU/Cache) | `feat/long-*` |
| **Trương Huy Đồng** (`@Dongg-dev`) | **Cổng 2 — Merchant Dashboard** (Quản lý toàn bộ 1 shop) | **`SCR-11`**, **`SCR-12`**, **`SCR-13`**, **`SCR-14`** (chỉnh theme/logo/banner/PDF RAG), **`SCR-15`**, **`SCR-16`**, **`SCR-17`** *(7 màn)* | `catalog/` (CRUD SP/SKU/cờ `supports_tryon`), `orders/` (xử lý đơn/đổi size), `inventory/`, `coupons/` | **`apps/ai/analytics_cpu/`** (Time-Decay `S(p,t)`, Conversion Gap, K-Means `k=2..6` cho `SCR-12`) + **`apps/ai/media_pipeline/`** (OpenCV/MediaPipe kiểm định ảnh SP tải lên ở `SCR-13`) | **`ABL-04`** (Time-Decay & K-Means) + kiểm định ảnh mờ | `feat/dong-*` |
| **Nguyễn Đức Linh** (`@vitcon216`) | **Cổng 3 — Storefront Mua Hàng** (Toàn bộ trang mua hàng cho khách) | **`SCR-03`**, **`SCR-04`**, **`SCR-05`**, **`SCR-06`**, **`SCR-07`**, **`SCR-08`**, **`SCR-09`**, **`SCR-10`** *(8 màn)* | `store/` (Storefront công khai đa ngành hàng, giỏ hàng, 3 Consent AI, checkout/tra đơn khách) | **`apps/ai/{embeddings,rag_engine,local_tools}/`** + **`dataset/`** (Tìm kiếm kép `512d+1024d`, Hybrid RAG `RRF k=60`, Ollama Qwen + 5 Local Tools cho `SCR-04/07`, AR Webcam `SCR-09` & VTON UI `SCR-10`) | **`ABL-01`**, **`ABL-02`** (`E01–E30`, `Q01–Q12`) & FPS AR (`ABL-03`) | `feat/linh-*` |

## 2. Phân Vùng Thư Mục Mã Nguồn (0 Chồng Chéo)

- **Nguyễn Hoàng Long (`@LongHoang05`) — Cổng 1 (Platform & Super Admin):**
  - Frontend: `apps/web/src/app/(platform)/**`, `apps/web/src/app/super-admin/**`, `apps/web/src/components/{auth,super-admin}/**`
  - Backend: `apps/api/src/{auth,tenants,platform,payments,common,health}/**`
  - AI / Infra: `apps/vton-worker/**`, `infra/**`, `.github/**`
- **Trương Huy Đồng (`@Dongg-dev`) — Cổng 2 (Merchant Dashboard):**
  - Frontend: `apps/web/src/app/dashboard/**`, `apps/web/src/components/{dashboard,orders,ui}/**`
  - Backend: `apps/api/src/{catalog,orders,inventory,coupons}/**`
  - AI: `apps/ai/{analytics_cpu,media_pipeline}/**`, `apps/ai/tests/test_{analytics,media}_*.py`
- **Nguyễn Đức Linh (`@vitcon216`) — Cổng 3 (Storefront Mua Hàng):**
  - Frontend: `apps/web/src/app/s/[slug]/**`, `apps/web/src/components/{storefront,consent,ai-stylist,tryon}/**`, `apps/web/src/lib/{storefront-*,cart-storage,consent-storage,format}.ts`, `apps/web/public/images/storefront/**`
  - Backend: `apps/api/src/store/**`
  - AI / Dataset: `apps/ai/{embeddings,rag_engine,local_tools}/**`, `apps/ai/tests/test_{embed,rag,stylist,tools}_*.py`, `dataset/**`

> **Lưu ý kế thừa:** PR `#1` của Đồng đã xây sẵn UI Kit (`components/ui/*`), 03 Consent AI (`components/consent/*`), nền `SCR-03/05` và `store/`/`catalog/` trên `main`. Linh kế thừa trực tiếp thư mục Storefront (`/s/[slug]/**`, `components/storefront/**`, `store/`) và cập nhật về **01 base theme mặc định trung tính** (`DESIGN.md` v2.0) + **5 ngành hàng thời trang** + **cờ `supports_tryon`** + **8 ảnh thật trong `apps/web/public/images/storefront/`**.

## 3. Khóa Tệp Điểm Nóng (Hotspot Files — Tránh Merge Conflict)

| Tệp / Thư mục điểm nóng | Người giữ khóa (Approver) | Quy tắc chỉnh sửa |
| :--- | :--- | :--- |
| `apps/api/prisma/schema.prisma`, `infra/sql/*` | Nguyễn Hoàng Long | Không tự sửa trong PR tính năng; mở PR riêng có review cả nhóm |
| `packages/contracts/*` | Nguyễn Hoàng Long + thành viên liên quan | Cập nhật `openapi-*.yaml` / `sse-events.d.ts` TRƯỚC khi đổi payload code |
| `apps/api/src/app.module.ts`, `apps/api/src/main.ts` | Nguyễn Hoàng Long | Đã import sẵn 9 module từ Phase 0 — không cần sửa trong Sprint |
| `apps/web/src/app/globals.css`, `DESIGN.md` | Nguyễn Hoàng Long | Đã chốt 01 base theme trung tính (`#18181B` / `#0F766E` / `#FFFFFF`) và `@theme` override cho `theme_config` |
| `package.json` (gốc & từng app), `pnpm-lock.yaml` | Nguyễn Hoàng Long | Thông báo nhóm trước khi thêm dependency mới |
| `infra/docker-compose.yml`, `infra/Caddyfile`, `.github/*` | Nguyễn Hoàng Long | Chỉ thay đổi qua PR hạ tầng riêng |
