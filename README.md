# Nền tảng SaaS Bán hàng Thời trang Multi-Tenant tích hợp AI tự host

- **Đề tài Khóa luận Tốt nghiệp (KLTN):** Xây dựng nền tảng SaaS bán hàng thời trang tích hợp AI tư vấn phối đồ, thử đồ thời gian thực và phân tích hành vi khách hàng
- **Lớp / Khóa:** `DHTI17A1HN` – Khoa Công nghệ Thông tin, Trường ĐH Kinh tế – Kỹ thuật Công nghiệp (UNETI)
- **Nhóm thực hiện (03 thành viên):** Nguyễn Hoàng Long (`@LongHoang05` – Nhóm trưởng), Trương Huy Đồng (`@Dongg-dev`), Nguyễn Đức Linh (`@vitcon216`)
- **Kiến trúc cốt lõi:** Monorepo (`Next.js 15` + `React 19` + `Tailwind CSS v4` + `NestJS 12` + `Prisma` + `FastAPI` + `PostgreSQL 16 / pgvector / FORCE RLS` + `Redis 7` + `RustFS` + `Caddy 2` + **100% AI mã nguồn mở tự host, 0 API key AI thương mại ngoài**).

---

## 1. Phân Công Full-Stack Theo Chức Năng — Mỗi Người 1 Tính Năng AI

**Nguyên tắc Vertical Slice:** Mỗi thành viên phụ trách trọn gói **1 cụm Core Commerce + 1 trụ cột AI** (tự làm đủ Backend API + AI/ML + Giao diện Frontend `SCR-*` + Unit/Integration Test + Thực nghiệm Ablation) trong đúng vùng thư mục sở hữu để 3 người chạy song song **0 chờ đợi, 0 merge conflict**.

| Thành viên (GitHub) | Nhánh Git | Cụm Nghiệp vụ Core | **Trụ cột AI phụ trách trọn gói** | Thư mục ĐƯỢC SỬA (0 trùng lặp) | Màn hình (`SCR`) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Nguyễn Hoàng Long** (`@LongHoang05`) | `feat/long-*` | `AUTH` (JWT/RBAC), `TENANTS` (Mở shop 1-click, RLS), `ORDERS` (Đặt đơn, đổi size), `INVENTORY` (Giữ chỗ TTL 15p), `PAYMENTS` (VietQR SVG-first + SePay HMAC SSE), Docker/CI | **AI #3 — Phân tích hành vi & K-Means Insights:** `user_events` (chống `PURCHASE` giả), Time-Decay `S(p,t)` (`T½=7d`), Conversion Gap (`P75`, `τ=0.10`), K-Means `k=2..6` (`Silhouette`), Phễu AI & **`ABL-04`** | • `apps/api/src/{auth,tenants,orders,inventory,payments}/`<br>• `apps/ai/analytics_cpu/`<br>• `apps/web/src/components/{auth,orders}/`<br>• `apps/web/src/app/(platform)/{register-shop,login}/`<br>• `apps/web/src/app/dashboard/{page.tsx,insights,orders,staff}/`<br>• `apps/web/src/app/super-admin/tenants/` | **7 SCR:** `SCR-01, 02, 11, 12, 15, 17, 19` |
| **Trương Huy Đồng** (`@Dongg-dev`) | `feat/dong-*` | UI Kit chung (`shadcn/ui`, 03 Consent AI, Bottom Nav 375px), `STORE` (Theme JSONB), `CATALOG` (Danh mục, SP, SKU, size), `COUPONS` (Voucher & cờ AI), Storefront, PDP, Giỏ hàng/Checkout, Đơn khách | **AI #2 — Thử đồ Hybrid Try-On (AR + FASHN VTON v1.5):** Kiểm định ảnh OpenCV/MediaPipe (`T_blur=80`, `Y/V`), **AR Overlay Webcam cục bộ** (MediaPipe Pose WASM, Affine/Homography, size `±1`), **FASHN VTON v1.5** (`BRPOP vton:jobs c=1`, SHA-256 cache, hoàn quota OOM, nhãn AI + xóa 24h) & **`ABL-03`** | • `apps/api/src/{store,catalog,coupons}/`<br>• `apps/ai/media_pipeline/`<br>• `apps/vton-worker/`<br>• `apps/web/src/components/{ui,consent,storefront,tryon}/`<br>• `apps/web/src/app/(platform)/page.tsx`<br>• `apps/web/src/app/s/[slug]/{layout.tsx,page.tsx,products/[productSlug],checkout,orders,tryon/**}`<br>• `apps/web/src/app/dashboard/{products,coupons}/` | **8 SCR:** `SCR-03, 05, 06, 08, 09, 10, 13, 16` |
| **Nguyễn Đức Linh** (`@vitcon216`) | `feat/linh-*` | `PLATFORM` (Giám sát hệ thống, Redis/VRAM), Cấu hình PDF RAG & VietQR (`SCR-14`), Super Admin Portal (`SCR-18`, `SCR-20`), Bộ **Dataset mẫu 2 shop** (`urban-basic`, `street-vibe`, `manifest.csv`, 2 PDF) | **AI #1 — AI Stylist Chatbot + Tìm kiếm kép & Phối đồ:** Dual Embedding (`FashionCLIP 512d` + `Vietnamese_Embedding 1024d`), Tìm kiếm kép & Phối đồ `Score(a,b)`, Hybrid RAG (`RRF k=60`), Ollama Qwen + **5 Local Tools** (trích dẫn PDF, xác nhận thêm giỏ), `ai_usage_logs` & **`ABL-01`, `ABL-02`** | • `apps/api/src/platform/`<br>• `apps/ai/{embeddings,rag_engine,local_tools}/`<br>• `dataset/`<br>• `apps/web/src/components/ai-stylist/`<br>• `apps/web/src/app/s/[slug]/products/page.tsx`<br>• `apps/web/src/app/dashboard/settings/`<br>• `apps/web/src/app/super-admin/{page.tsx,ai-logs}/` | **5 SCR:** `SCR-04, 07, 14, 18, 20` + Dataset |

### Tệp điểm nóng bị KHÓA (CẤM tự ý sửa trong PR tính năng)
- `apps/api/prisma/schema.prisma`, `infra/sql/*`
- `apps/api/src/app.module.ts`, `apps/api/src/main.ts` *(đã import sẵn đủ 9 module từ Phase 0)*
- `packages/contracts/*` *(muốn đổi JSON/SSE phải mở PR nhỏ riêng thống nhất trước khi code)*
- `apps/web/src/app/globals.css`, `DESIGN.md`, `package.json` (gốc & từng app), `pnpm-lock.yaml`

### Lộ trình song song 04 Tuần (28 ngày)

| Tuần | Nguyễn Hoàng Long (`@LongHoang05` · **AI #3**) | Trương Huy Đồng (`@Dongg-dev` · **AI #2**) | Nguyễn Đức Linh (`@vitcon216` · **AI #1**) | Mốc Gate |
| :--- | :--- | :--- | :--- | :--- |
| **Tuần 1** (N1–7) | Docker (`Caddy/PG16/Redis/RustFS`), SQL RLS/Seed (`001..003`), trọn bộ `AUTH` + `TENANTS` (API + UI `SCR-01, 02` + Test) | UI Kit `shadcn/ui`, 03 Consent AI nguyên văn, Bottom Nav 375px, Storefront 2 theme (`SCR-03`, `SCR-05`) + API CRUD `store` & `catalog` | Kéo model tự host (`Ollama`, `FashionCLIP`, `bge-m3`), tạo `dataset/` (50–60 ảnh + `manifest.csv` + 2 PDF Shop A/B), xây `apps/ai/embeddings/` | **Gate 1:** `TC-TEN-01` = 0% rò rỉ Shop A↔B; Docker healthy; xong UI Kit & dataset |
| **Tuần 2** (N8–14) | Trọn bộ `INV` (giữ chỗ TTL 15p), `ORDER` (`SCR-15`), `PAY` (VietQR SVG-first + SePay HMAC raw body + SSE), `SCR-17` (Kho & Staff), `SCR-19` (Tenants) | Trọn bộ `SCR-06` (Checkout/VietQR), `SCR-08` (Đơn khách), `SCR-16` (Voucher & cờ AI), `SCR-13` (SP + kiểm định ảnh OpenCV `apps/ai/media_pipeline/`) | Xây **AI #1**: Tìm kiếm kép & `Score(a,b)` + UI `SCR-04`; Ingest PDF + UI `SCR-14`; Hybrid RAG (`RRF k=60`) + Ollama + **5 Local Tools** + UI Drawer `SCR-07` | **Gate 2:** Mua sandbox SePay `PAID` qua SSE; AI Stylist 0 bịa giá/SKU |
| **Tuần 3** (N15–21) | Xây **AI #3**: Chặn `PURCHASE` giả, `apps/ai/analytics_cpu/` (Time-Decay `T½=7d`, Conversion Gap, K-Means `k=2..6`) + UI `SCR-11`, `SCR-12` + Cron TTL 15p/24h | Xây **AI #2**: `SCR-09` AR Overlay Webcam cục bộ (Affine/Homography + size `±1`) và `SCR-10` + `apps/vton-worker/` (FASHN VTON v1.5, SHA-256 cache, hoàn quota OOM, `[Xóa ảnh ngay]`) | Hoàn thiện API `apps/api/src/platform/` + UI Super Admin `SCR-18` (giám sát GPU/Redis) và `SCR-20` (bảng `ai_usage_logs` duy nhất) | **Gate 3:** AR mượt & 0 byte video gửi server; VTON hoàn quota khi OOM; K-Means ra cụm |
| **Tuần 4** (N22–28) | Chạy TC bảo mật/cạnh tranh + thực nghiệm **`ABL-04`** (Time-Decay & K-Means), rà Swagger `/api/docs`, tổng hợp KLTN QĐ 828 | Chạy TC UI/AR/VTON/Consent + thực nghiệm **`ABL-03`** (FPS AR, lọc ảnh mờ, Cache Hit VTON), quay video demo dự phòng | Chạy 30 câu Eval `E01–E30` (**`ABL-01`**) & 12 truy vấn song ngữ `Q01–Q12` (**`ABL-02`**), kiểm chứng 0% rò rỉ Shop A↔B | **Gate 4:** Pass 100% Must; nộp báo cáo QĐ 828 + slide + video |

> **Bộ Prompt chuẩn cho AI của từng thành viên:** xem và copy trực tiếp tại [docs/ai-context/TEAM_AI_PROMPTS.md](docs/ai-context/TEAM_AI_PROMPTS.md).

---

## 2. Cấu trúc Monorepo

- `apps/web/` — Next.js 15 App Router + React 19 + Tailwind CSS v4 + shadcn/ui (Storefront, Merchant Dashboard, Super Admin, AR Overlay)
- `apps/api/` — NestJS 12 (ESM, TypeScript strict) + Prisma + PostgreSQL 16 FORCE RLS (`runInTenant()`)
- `apps/ai/` — FastAPI (Python 3.11+) tách 5 package độc lập (`analytics_cpu/` Long · `media_pipeline/` Đồng · `embeddings/`, `rag_engine/`, `local_tools/` Linh)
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
2. **Chạy Web + API cùng lúc trong 1 lệnh:**
   ```bash
   npm run dev   # (Windows PowerShell bị khóa .ps1 thì chạy 1 lần: Set-ExecutionPolicy -Scope CurrentUser RemoteSigned)
   ```
   - Web: `http://localhost:3000` (`/register-shop`, `/login`, `/s/urban-basic`, `/s/street-vibe`)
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

- **CẤM push thẳng lên `main`.** Luôn kéo `main` mới nhất rồi tách nhánh theo tên mình (`feat/long-*`, `feat/dong-*`, `feat/linh-*`).
- Mở Pull Request điền đủ checklist `.github/pull_request_template.md`, đợi 4 job CI xanh (`web`, `api`, `ai`, `secret-scan`) và >= 1 approve theo `.github/CODEOWNERS`.
- Chi tiết xem tại [AGENTS.md](AGENTS.md) và [docs/ai-context/GIT_WORKFLOW.md](docs/ai-context/GIT_WORKFLOW.md).
