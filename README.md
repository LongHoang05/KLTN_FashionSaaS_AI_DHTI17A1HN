# Nền tảng SaaS Bán hàng Thời trang Multi-Tenant tích hợp AI tự host

- **Đề tài Khóa luận Tốt nghiệp (KLTN):** Xây dựng nền tảng SaaS bán hàng thời trang tích hợp AI tư vấn phối đồ, thử đồ thời gian thực và phân tích hành vi khách hàng
- **Lớp / Khóa:** `DHTI17A1HN` – Khoa Công nghệ Thông tin, Trường ĐH Kinh tế – Kỹ thuật Công nghiệp (UNETI)
- **Nhóm thực hiện (03 thành viên):** Nguyễn Hoàng Long (`@LongHoang05` – Nhóm trưởng), Trương Huy Đồng (`@Dongg-dev`), Nguyễn Đức Linh (`@vitcon216`)
- **Kiến trúc cốt lõi:** Monorepo (`Next.js 15` + `React 19` + `Tailwind CSS v4` + `NestJS 12` + `Prisma` + `FastAPI` + `PostgreSQL 16 / pgvector / FORCE RLS` + `Redis 7` + `RustFS` + `Caddy 2` + **100% AI mã nguồn mở tự host, 0 API key AI thương mại ngoài**).
- **Định hướng giao diện & danh mục (`DESIGN.md` v2.0):** **01 base theme mặc định trung tính** (`#FFFFFF` / `#F8FAFC` / `#18181B`, màu nhấn `#0F766E` dùng tiết chế cho AI/AR) — chủ shop tự tùy chỉnh màu sắc/logo/banner/sáng-tối qua `tenants.theme_config` tại `SCR-14`; hỗ trợ **05 nhóm danh mục thời trang** (*Áo, Quần & Váy, Giày dép, Túi xách, Trang sức & Đồng hồ*) với cờ `supports_tryon` (chỉ bật thử đồ AR/VTON cho quần áo).

---

## 1. Phân Công Theo 03 Cổng Độc Lập (Full-Stack + 1 Cụm AI / Người)

Tách tuyệt đối 03 cổng giao diện (**Platform & Super Admin** · **Merchant Dashboard** · **Storefront Mua Hàng**) cùng Backend & AI tương ứng để 3 thành viên chạy song song **0 chờ đợi, 0 merge conflict**.

| Thành viên (GitHub) | Nhánh Git | **Cổng giao diện phụ trách** | Màn hình (`SCR`) | Backend API (`apps/api/src/`) | **Cụm AI / Hạ tầng đi kèm** |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Nguyễn Hoàng Long** (`@LongHoang05`) | `feat/long-*` | **Cổng 1 — Platform SaaS & Super Admin** (Quản lý toàn bộ các shop) | `/`, `SCR-01`, `SCR-02`, `SCR-18`, `SCR-19`, `SCR-20` *(6 màn)* | `auth/`, `tenants/`, `platform/`, `payments/` (VietQR SVG-first + SePay HMAC SSE), `common/`, `health/` + `infra/`, CI/CD | **`apps/vton-worker/`** (`FASHN VTON v1.5`, hàng đợi Redis `vton:jobs`, hoàn quota OOM, log VRAM/GPU lên `SCR-18/20`) |
| **Trương Huy Đồng** (`@Dongg-dev`) | `feat/dong-*` | **Cổng 2 — Merchant Dashboard** (Quản lý toàn bộ 1 shop) | `SCR-11`, `SCR-12`, `SCR-13`, `SCR-14` (tùy chỉnh theme/logo/banner/PDF RAG), `SCR-15`, `SCR-16`, `SCR-17` *(7 màn)* | `catalog/` (SP/SKU/`supports_tryon`), `orders/`, `inventory/`, `coupons/` | **`apps/ai/analytics_cpu/`** (Time-Decay, Conversion Gap, K-Means cho `SCR-12`) + **`apps/ai/media_pipeline/`** (OpenCV/MediaPipe kiểm định ảnh tải lên `SCR-13`) |
| **Nguyễn Đức Linh** (`@vitcon216`) | `feat/linh-*` | **Cổng 3 — Storefront Mua Hàng** (Toàn bộ trang mua hàng cho khách) | `SCR-03`, `SCR-04`, `SCR-05`, `SCR-06`, `SCR-07`, `SCR-08`, `SCR-09`, `SCR-10` *(8 màn)* | `store/` (Storefront đa ngành hàng, giỏ hàng, 3 Consent AI, đặt hàng/tra đơn khách) | **`apps/ai/{embeddings,rag_engine,local_tools}/`** + `dataset/` (Tìm kiếm kép `512d+1024d`, Hybrid RAG `RRF k=60`, Ollama Qwen + 5 Local Tools, AR Webcam & VTON UI) |

### Tệp điểm nóng bị KHÓA (CẤM tự ý sửa trong PR tính năng)
- `apps/api/prisma/schema.prisma`, `infra/sql/*`
- `apps/api/src/app.module.ts`, `apps/api/src/main.ts` *(đã import sẵn đủ 9 module từ Phase 0)*
- `packages/contracts/*` *(muốn đổi JSON/SSE phải mở PR nhỏ riêng thống nhất trước khi code)*
- `apps/web/src/app/globals.css`, `DESIGN.md`, `package.json` (gốc & từng app), `pnpm-lock.yaml`

> **Bộ Prompt chuẩn cho AI của cả 03 thành viên:** xem và copy trực tiếp tại [docs/ai-context/TEAM_AI_PROMPTS.md](docs/ai-context/TEAM_AI_PROMPTS.md) và chi tiết sở hữu thư mục tại [docs/ai-context/TEAM_OWNERSHIP.md](docs/ai-context/TEAM_OWNERSHIP.md).

---

## 2. Cấu trúc Monorepo

- `apps/web/` — Next.js 15 App Router + React 19 + Tailwind CSS v4 + UI Kit (tách 3 route gốc: `(platform)/` & `super-admin/` Long · `dashboard/` Đồng · `s/[slug]/` Linh)
- `apps/api/` — NestJS 12 (ESM, TypeScript strict) + Prisma + PostgreSQL 16 FORCE RLS (`runInTenant()`)
- `apps/ai/` — FastAPI (Python 3.11+) tách 5 package độc lập (`analytics_cpu/`, `media_pipeline/` Đồng · `embeddings/`, `rag_engine/`, `local_tools/` Linh)
- `apps/vton-worker/` — GPU Worker `FASHN VTON v1.5` (`concurrency=1`, `BRPOP vton:jobs`) (Long)
- `packages/contracts/` — OpenAPI 3.1 (`openapi-public.yaml`, `openapi-internal-ai.yaml`), `sse-events.d.ts`, mẫu SePay Webhook
- `infra/` — `docker-compose.yml`, `Caddyfile`, `.env.example`, script khởi tạo bucket RustFS & SQL RLS/Seed (`infra/sql/`)
- `docs/ai-context/` — Bộ tài liệu chắt lọc gọn cho AI & thành viên nhóm (`TEAM_OWNERSHIP.md`, `TEAM_AI_PROMPTS.md`, `PRODUCT_AND_SCREENS.md`, `AI_RULES_SHORT.md`, `GIT_WORKFLOW.md`, `SETUP_DOCKER.md`, `SETUP_SKILLS.md`, `wireframes/`)
- `docs/reference/` — Toàn bộ tài liệu BA/SAD/DB/API gốc (`.docx`, `.xlsx`, `.zip`) — chỉ tra cứu khi cần, không nạp mặc định vào AI context.

---

## 3. Khởi chạy nhanh (Local Dev)

1. **Cài dependencies Node** (yêu cầu Node 22 LTS / 24 + `pnpm`):
   ```bash
   corepack enable pnpm
   pnpm install
   ```
2. **Chạy Web + API cùng lúc trong 1 lệnh:**
   ```bash
   npm run dev   # (Windows PowerShell bị khóa .ps1 thì chạy 1 lần: Set-ExecutionPolicy -Scope CurrentUser RemoteSigned)
   ```
   - Web: `http://localhost:3000` (`/`, `/register-shop`, `/login`, `/s/urban-basic`, `/dashboard`, `/super-admin`)
   - API Swagger: `http://localhost:4000/api/docs`
3. **Chạy AI Service (`http://localhost:8000/internal/docs`):**
   ```bash
   cd apps/ai
   python -m venv .venv
   # Windows: .venv\Scripts\activate  |  Linux/macOS: source .venv/bin/activate
   pip install -r requirements.txt
   uvicorn app.main:app --reload --port 8000
   ```
4. **Kiểm chứng trước khi mở PR:**
   ```bash
   pnpm typecheck && pnpm lint && pnpm test && pnpm build
   # và trong apps/ai/:
   ruff check . && pytest
   ```
5. **Hạ tầng Docker & DB RLS/Seed:** Tạo `infra/.env` từ `infra/.env.example` (không commit `.env`), xem chi tiết tại [docs/ai-context/SETUP_DOCKER.md](docs/ai-context/SETUP_DOCKER.md) và [docs/ai-context/README_DB.md](docs/ai-context/README_DB.md).

---

## 4. Luồng Git Nhóm

- **CẤM push thẳng lên `main`.** Luôn kéo `main` mới nhất (`git checkout main && git pull origin main`) rồi tách nhánh theo tên mình (`feat/long-*`, `feat/dong-*`, `feat/linh-*`).
- Mở Pull Request điền đủ checklist `.github/pull_request_template.md`, đợi 4 job CI xanh (`web`, `api`, `ai`, `secret-scan`) và >= 1 approve theo `.github/CODEOWNERS`.
- Chi tiết xem tại [AGENTS.md](AGENTS.md) và [docs/ai-context/GIT_WORKFLOW.md](docs/ai-context/GIT_WORKFLOW.md).
