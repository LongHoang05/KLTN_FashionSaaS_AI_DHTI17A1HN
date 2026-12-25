# Nền tảng SaaS Bán hàng Thời trang Multi-Tenant tích hợp AI tự host

- **Đề tài Khóa luận Tốt nghiệp (KLTN):** Xây dựng nền tảng SaaS bán hàng thời trang tích hợp AI tư vấn phối đồ, thử đồ thời gian thực và phân tích hành vi khách hàng
- **Lớp / Khóa:** `DHTI17A1HN` – Khoa Công nghệ Thông tin, Trường ĐH Kinh tế – Kỹ thuật Công nghiệp (UNETI)
- **Nhóm thực hiện (03 thành viên):** Nguyễn Hoàng Long (`@LongHoang05` – Nhóm trưởng), Trương Huy Đồng (`@Dongg-dev`), Nguyễn Đức Linh (`@vitcon216`)
- **Kiến trúc cốt lõi:** Monorepo (`Next.js 15` + `React 19` + `Tailwind CSS v4` + `NestJS 12` + `Prisma` + `FastAPI` + `PostgreSQL 16 / pgvector / FORCE RLS` + `Redis 7` + `RustFS` + `Caddy 2` + **100% AI mã nguồn mở tự host, 0 API key AI thương mại ngoài**).

---

## 1. Phân Công Công Việc & Phân Vùng Chống Xung Đột (`RTM v1.1`)

Mỗi thành viên (và AI coding agent của thành viên đó) **CHỈ được sửa/tạo tệp trong vùng sở hữu của mình** để 3 người code song song không bao giờ merge conflict.

| Thành viên (GitHub) | Tải công việc (`RTM v1.1`) | Nhánh Git | Thư mục ĐƯỢC SỬA | Module `apps/api/src/` | Màn hình (`SCR`) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Nguyễn Hoàng Long** (`@LongHoang05`) | **38 FR** · `134,0h` (33,5%) · 14 bảng DB · 8 TC | `feat/long-*` | `apps/api/src/{auth,tenants,orders,inventory,payments,common,health}/`, `infra/`, `.github/` | `auth`, `tenants`, `orders`, `inventory`, `payments` | `SCR-01, 02, 15, 17, 19` |
| **Trương Huy Đồng** (`@Dongg-dev`) | **38 FR** · `132,0h` (33,0%) · 8 bảng DB · 8 TC | `feat/dong-*` | `apps/web/` *(trừ 4 mục AI của Linh)*, `apps/api/src/{store,catalog,coupons,platform}/` | `store`, `catalog`, `coupons`, `platform` | `SCR-03..06, 08, 09, 11, 13, 14, 16, 18` |
| **Nguyễn Đức Linh** (`@vitcon216`) | **29 FR** · `133,5h` (33,4%) · 11 bảng DB · 8 TC + 4 Ablation | `feat/linh-*` | `apps/ai/`, `apps/vton-worker/`, `dataset/`, và 4 mục UI AI: `apps/web/src/components/ai-stylist/`, `.../tryon/vton/`, `.../dashboard/insights/`, `.../super-admin/ai-logs/` | *(Không sửa `apps/api` — chạy FastAPI `/internal/*`)* | `SCR-07, 10, 12, 20` |

### Tệp điểm nóng bị KHÓA (CẤM tự ý sửa trong PR tính năng)
- `apps/api/prisma/schema.prisma`, `infra/sql/*`
- `apps/api/src/app.module.ts`, `apps/api/src/main.ts` *(đã import sẵn đủ 9 module từ Phase 0)*
- `packages/contracts/*` *(muốn đổi JSON/SSE phải mở PR nhỏ riêng thống nhất trước khi code)*
- `apps/web/src/app/globals.css`, `DESIGN.md`, `package.json` (gốc & từng app), `pnpm-lock.yaml`

### Lộ trình song song 04 Tuần (28 ngày)

| Tuần | Nguyễn Hoàng Long (`@LongHoang05`) | Trương Huy Đồng (`@Dongg-dev`) | Nguyễn Đức Linh (`@vitcon216`) | Mốc Gate |
| :--- | :--- | :--- | :--- | :--- |
| **Tuần 1** (N1–7) | Docker (`Caddy/PG16/Redis/RustFS`), SQL RLS/Seed (`001..003`), API `AUTH` (`FR-AUTH-001..005`) + `TENANT` (`FR-TENANT-001..006`) | UI Kit `shadcn/ui`, 03 Consent AI, Bottom Nav 375px, Storefront 2 theme (`SCR-03..05`), khởi động API `STORE` + `CATALOG` | Kéo model tự host (`Ollama`, `FashionCLIP`, `bge-m3`, `FASHN VTON v1.5`), tạo `dataset/` (50–60 ảnh + `manifest.csv` + 2 PDF + seed events), khung `media_pipeline` & `embeddings` | **Gate 1:** `TC-TEN-01` = 0% rò rỉ Shop A↔B; Docker healthy; xong UI Kit & dataset |
| **Tuần 2** (N8–14) | API `INV` (giữ kho TTL 15p), `ORDER`, `PAY` (VietQR SVG-first + SePay HMAC raw body + SSE), `COUPON-002/004/005`, `MEDIA-001/004` | Hoàn thiện API `STORE`, `CATALOG`, `COUPON-001/003`, `PLATFORM`; ghép UI thật `SCR-01..06, 08, 13, 14, 16, 18..19` & Drawer SSE `SCR-07` | Hoàn thiện `apps/ai/`: OpenCV/MediaPipe (`T_blur=80`), Dual Embedding (`512d+1024d`), Search kép + `Score(a,b)`, PDF RAG (`RRF k=60`), Ollama + 5 Local Tools, `ai_usage_logs` | **Gate 2:** Mua sandbox SePay `PAID` qua SSE; AI Stylist 0 bịa giá/SKU |
| **Tuần 3** (N15–21) | Cron TTL 15p/24h, `exchange_requests` (đổi size `<= 7d`), `SUB-001` quota guard, `BEH-003` chặn `PURCHASE` giả, `VTON-003` Redis `vton:jobs` (`c=1`) | `SCR-09` AR Overlay Webcam cục bộ (MediaPipe Pose WASM, Affine/Homography, ước lượng size), UI `SCR-10` (Before/After + `[Xóa ảnh ngay]`), `SCR-11`, `BEH-001` | `apps/vton-worker/` (`FASHN VTON v1.5`, SHA-256 cache, hoàn quota khi OOM/timeout `90s`), `analytics_cpu/` (Time-Decay `T½=7d`, Conversion Gap, K-Means `k=2..6`, `REP-002`), nối `SCR-12`, `SCR-20` | **Gate 3:** AR mượt & 0 byte video gửi server; VTON hoàn quota khi OOM |
| **Tuần 4** (N22–28) | 8 TC bảo mật/cạnh tranh, rà Swagger `/api/docs`, đóng gói demo & tổng hợp KLTN QĐ 828 | 8 TC UI/AR/Consent, đo FPS AR (`ABL-03`), quay video demo dự phòng, slide UI/AR | 8 TC AI/ML + 04 Ablation (`ABL-01..04`, `E01–E30`, `Q01–Q12`), xuất biểu đồ số liệu thật & slide AI | **Gate 4:** Pass 100% Must; nộp báo cáo QĐ 828 + slide + video |

> **Bộ Prompt giao việc chuẩn cho AI của từng thành viên:** xem và copy trực tiếp tại [docs/ai-context/TEAM_AI_PROMPTS.md](docs/ai-context/TEAM_AI_PROMPTS.md) (và mẫu tạo tác vụ mới tại [docs/ai-context/AI_TASK_PROMPT_TEMPLATE.md](docs/ai-context/AI_TASK_PROMPT_TEMPLATE.md)).

---

## 2. Cấu trúc Monorepo

- `apps/web/` — Next.js 15 App Router + React 19 + Tailwind CSS v4 + shadcn/ui (Storefront, Merchant Dashboard, Super Admin, AR Overlay)
- `apps/api/` — NestJS 12 (ESM, TypeScript strict) + Prisma + PostgreSQL 16 FORCE RLS (`runInTenant()`)
- `apps/ai/` — FastAPI (Python 3.11+) phục vụ MediaPipe/OpenCV, Dual Embedding, Hybrid RAG/RRF, Local Tools, K-Means/Time-Decay
- `apps/vton-worker/` — GPU Worker `FASHN VTON v1.5` (`concurrency=1`, `BRPOP vton:jobs`)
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
2. **Chạy thử 3 dịch vụ cục bộ (mở 3 terminal):**
   - Web (`http://localhost:3000`): `pnpm dev:web` *(Windows PowerShell bị chặn `.ps1` dùng `pnpm.cmd dev:web`)*
   - API (`http://localhost:4000/api/v1/health` & `/api/docs`): `pnpm dev:api`
   - AI (`http://localhost:8000/internal/health` & `/internal/docs`):
     ```bash
     cd apps/ai
     python -m venv .venv
     # Windows: .venv\Scripts\activate  |  Linux/macOS: source .venv/bin/activate
     pip install -r requirements.txt
     uvicorn app.main:app --reload --port 8000
     ```
3. **Chạy kiểm chứng trước khi mở PR:**
   ```bash
   pnpm typecheck && pnpm lint && pnpm test && pnpm build
   # và trong apps/ai/:
   ruff check . && pytest
   ```
4. **Hạ tầng Docker & DB RLS/Seed:** Tạo `infra/.env` từ `infra/.env.example` (không commit `.env`), xem chi tiết tại [docs/ai-context/SETUP_DOCKER.md](docs/ai-context/SETUP_DOCKER.md) và [docs/ai-context/README_DB.md](docs/ai-context/README_DB.md).

---

## 4. Luồng Git Nhóm

- **CẤM push thẳng lên `main`.** Luôn kéo `main` mới nhất rồi tách nhánh theo tên mình (`feat/long-*`, `feat/dong-*`, `feat/linh-*`).
- Mở Pull Request điền đủ checklist `.github/pull_request_template.md`, đợi 4 job CI xanh (`web`, `api`, `ai`, `secret-scan`) và >= 1 approve theo `.github/CODEOWNERS`.
- Chi tiết xem tại [AGENTS.md](AGENTS.md) và [docs/ai-context/GIT_WORKFLOW.md](docs/ai-context/GIT_WORKFLOW.md).
