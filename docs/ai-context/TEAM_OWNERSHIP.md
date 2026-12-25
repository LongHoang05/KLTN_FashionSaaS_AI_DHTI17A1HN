# Phân Công Sở Hữu Full-Stack (Mỗi Thành Viên 1 Tính Năng AI)

Chốt theo phương án **Vertical Slice + 1 AI/người** (cân bằng đều ~33,3%/thành viên, tách biệt tuyệt đối thư mục Backend / AI / Frontend để code song song 0 xung đột).

## 1. Bảng Cân Bằng 03 Thành Viên

| Thành viên (GitHub) | Cụm Core Commerce | **Tính năng AI phụ trách trọn gói** | Màn hình (`SCR`) | Thực nghiệm Ablation | Nhánh Git |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Nguyễn Hoàng Long** (`@LongHoang05`) | `AUTH`, `TENANTS`, `ORDERS`, `INVENTORY`, `PAYMENTS` (VietQR/SePay) + Docker/CI | **AI #3 — Phân tích hành vi & K-Means Insights:** `user_events` (chống `PURCHASE` giả), Time-Decay `S(p,t)`, Conversion Gap, K-Means `k=2..6`, Phễu AI | **7 SCR:** `SCR-01, 02, 11, 12, 15, 17, 19` | **`ABL-04`** (Time-Decay & K-Means) | `feat/long-*` |
| **Trương Huy Đồng** (`@Dongg-dev`) | UI Kit (`shadcn/ui` + 03 Consent AI), `STORE`, `CATALOG`, `COUPONS`, Storefront/PDP/Checkout/Đơn khách | **AI #2 — Thử đồ Hybrid Try-On (AR + FASHN VTON v1.5):** Kiểm định ảnh OpenCV/MediaPipe (`T_blur=80`), AR Overlay Webcam (Affine/Homography), FASHN VTON v1.5 (SHA-256 cache, hoàn quota OOM) | **8 SCR:** `SCR-03, 05, 06, 08, 09, 10, 13, 16` | **`ABL-03`** (FPS AR, lọc ảnh mờ, Cache Hit VTON) | `feat/dong-*` |
| **Nguyễn Đức Linh** (`@vitcon216`) | `PLATFORM`, Cấu hình PDF RAG (`SCR-14`), Super Admin (`SCR-18, 20`), Dataset 2 shop mẫu | **AI #1 — AI Stylist Chatbot + Tìm kiếm kép & Phối đồ:** Dual Embedding (`512d+1024d`), Search kép + `Score(a,b)`, Hybrid RAG (`RRF k=60`), Ollama Qwen + **5 Local Tools**, `ai_usage_logs` | **5 SCR:** `SCR-04, 07, 14, 18, 20` + Dataset | **`ABL-01` & `ABL-02`** (`E01–E30`, `Q01–Q12`) | `feat/linh-*` |

## 2. Phân Vùng Thư Mục Mã Nguồn (0 Chồng Chéo)

- **Nguyễn Hoàng Long (`@LongHoang05`):**
  - `apps/api/src/{auth,tenants,orders,inventory,payments,common,health}/`, `infra/`, `.github/`
  - `apps/ai/analytics_cpu/`
  - `apps/web/src/components/{auth,orders}/`, `apps/web/src/app/(platform)/{register-shop,login}/`, `apps/web/src/app/dashboard/{page.tsx,insights,orders,staff}/`, `apps/web/src/app/super-admin/tenants/`
- **Trương Huy Đồng (`@Dongg-dev`):**
  - `apps/api/src/{store,catalog,coupons}/`
  - `apps/ai/media_pipeline/`, `apps/vton-worker/`
  - `apps/web/src/components/{ui,consent,storefront,tryon}/`, `apps/web/src/app/(platform)/page.tsx`, `apps/web/src/app/s/[slug]/{layout.tsx,page.tsx,products/[productSlug],checkout,orders,tryon/**}`, `apps/web/src/app/dashboard/{products,coupons}/`
- **Nguyễn Đức Linh (`@vitcon216`):**
  - `apps/api/src/platform/`
  - `apps/ai/{embeddings,rag_engine,local_tools}/`, `dataset/`
  - `apps/web/src/components/ai-stylist/`, `apps/web/src/app/s/[slug]/products/page.tsx`, `apps/web/src/app/dashboard/settings/`, `apps/web/src/app/super-admin/{page.tsx,ai-logs}/`

## 3. Khóa Tệp Điểm Nóng (Hotspot Files — Tránh Merge Conflict)

| Tệp / Thư mục điểm nóng | Người giữ khóa (Approver) | Quy tắc chỉnh sửa |
| :--- | :--- | :--- |
| `apps/api/prisma/schema.prisma`, `infra/sql/*` | Nguyễn Hoàng Long | Không tự sửa trong PR tính năng; mở PR riêng có review cả nhóm |
| `packages/contracts/*` | Nguyễn Hoàng Long + thành viên liên quan | Cập nhật `openapi-*.yaml` / `sse-events.d.ts` TRƯỚC khi đổi payload code |
| `apps/api/src/app.module.ts`, `apps/api/src/main.ts` | Nguyễn Hoàng Long | Đã import sẵn 9 module rỗng từ Phase 0 — không cần sửa trong Sprint |
| `apps/web/src/app/globals.css`, `DESIGN.md` | Trương Huy Đồng | Giữ ổn định semantic tokens Tailwind v4; chỉ sửa khi thống nhất UI Kit |
| `package.json` (gốc & từng app), `pnpm-lock.yaml` | Nguyễn Hoàng Long | Thông báo nhóm trước khi thêm dependency mới |
| `infra/docker-compose.yml`, `infra/Caddyfile`, `.github/*` | Nguyễn Hoàng Long | Chỉ thay đổi qua PR hạ tầng riêng |
