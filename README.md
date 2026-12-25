# Nền tảng SaaS Bán hàng Thời trang Multi-Tenant tích hợp AI tự host

- **Đề tài Khóa luận Tốt nghiệp (KLTN):** Xây dựng nền tảng SaaS bán hàng thời trang tích hợp AI tư vấn phối đồ, thử đồ thời gian thực và phân tích hành vi khách hàng
- **Lớp / Khóa:** `DHTI17A1HN` – Khoa Công nghệ Thông tin, Trường ĐH Kinh tế – Kỹ thuật Công nghiệp (UNETI)
- **Nhóm thực hiện (03 thành viên):** Nguyễn Hoàng Long (Nhóm trưởng), Trương Huy Đồng, Nguyễn Đức Linh
- **Kiến trúc cốt lõi:** Monorepo (`Next.js 15` + `NestJS` + `FastAPI` + `PostgreSQL 16 / pgvector / FORCE RLS` + `Redis 7` + `RustFS` + `Caddy 2` + 100% AI mã nguồn mở tự host, **0 API key AI thương mại ngoài**).

## Cấu trúc Monorepo

- `apps/web/` — Next.js 15 App Router + React 19 + Tailwind CSS v4 + shadcn/ui (Storefront, Merchant Dashboard, Super Admin, AR Overlay)
- `apps/api/` — NestJS (TypeScript strict) + Prisma + PostgreSQL 16 FORCE RLS (`runInTenant()`)
- `apps/ai/` — FastAPI (Python 3.11+) phục vụ MediaPipe/OpenCV, Dual Embedding, Hybrid RAG/RRF, Local Tools, K-Means/Time-Decay
- `apps/vton-worker/` — GPU Worker `FASHN VTON v1.5` (`concurrency=1`, `BRPOP vton:jobs`)
- `packages/contracts/` — OpenAPI 3.1 (`openapi-public.yaml`, `openapi-internal-ai.yaml`), `sse-events.d.ts`, mẫu SePay Webhook
- `infra/` — `docker-compose.yml`, `Caddyfile`, `.env.example`, script khởi tạo bucket RustFS & SQL RLS/Seed (`infra/sql/`)
- `docs/ai-context/` — Bộ tài liệu chắt lọc gọn cho AI & thành viên nhóm (`README_DB.md`, `README_API.md`, `SETUP_DOCKER.md`, `PRODUCT_AND_SCREENS.md`, `AI_RULES_SHORT.md`, `TEAM_OWNERSHIP.md`, `GIT_WORKFLOW.md`, `wireframes/`)
- `docs/reference/` — Toàn bộ tài liệu BA/SAD/DB/API gốc (`.docx`, `.xlsx`, `.zip`) — chỉ tham khảo khi cần, không đưa mặc định vào AI context.

## Khởi chạy nhanh (Local Dev)

1. Tạo `.env` từ mẫu:
   ```bash
   cp infra/.env.example infra/.env
   # Điền mật khẩu ngẫu nhiên mạnh cho Postgres, Redis, RustFS, JWT, X_INTERNAL_KEY, SEPAY_WEBHOOK_API_KEY
   ```
2. Cài đặt dependencies Node (yêu cầu Node 22 LTS / 24 + `pnpm`):
   ```bash
   corepack enable pnpm
   pnpm install
   ```
3. Chạy kiểm chứng toàn workspace:
   ```bash
   pnpm typecheck
   pnpm lint
   pnpm test
   ```
4. Môi trường Python (`apps/ai/`):
   ```bash
   cd apps/ai
   python -m venv .venv
   # Windows: .venv\Scripts\activate  |  Linux/macOS: source .venv/bin/activate
   pip install -r requirements.txt
   ruff check .
   pytest
   ```
5. Khởi chạy hạ tầng Docker & DB RLS/Seed: xem chi tiết tại [docs/ai-context/SETUP_DOCKER.md](docs/ai-context/SETUP_DOCKER.md) và [docs/ai-context/README_DB.md](docs/ai-context/README_DB.md).

## Luồng làm việc Git của nhóm

- Nhánh mặc định: `main` (**CẤM push thẳng lên `main`**; mọi thay đổi đi qua Pull Request có >= 1 review + CI xanh).
- Quy ước đặt nhánh: `feat/long-*`, `feat/dong-*`, `feat/linh-*` (hoặc `fix/<ten>-*`, `chore/<ten>-*`).
- Đọc kỹ [AGENTS.md](AGENTS.md), [docs/ai-context/TEAM_OWNERSHIP.md](docs/ai-context/TEAM_OWNERSHIP.md) và [docs/ai-context/GIT_WORKFLOW.md](docs/ai-context/GIT_WORKFLOW.md) trước khi mở PR.
