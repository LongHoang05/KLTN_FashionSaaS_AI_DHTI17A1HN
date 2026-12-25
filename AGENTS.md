# AGENTS.md — Luật Kỹ Thuật & Phạm Vi Bắt Buộc (KLTN Fashion SaaS AI)

Mọi AI coding agent và thành viên nhóm BẮT BUỘC tuân thủ các quy tắc dưới đây. Đọc thêm tài liệu chuyên sâu theo phạm vi: `DESIGN.md` & `docs/ai-context/wireframes/` (UI), `packages/contracts/*` (API/SSE), `docs/ai-context/AI_RULES_SHORT.md` (AI/ML), `docs/ai-context/TEAM_OWNERSHIP.md` (phân quyền).

## 1. Tech Stack & Ràng Buộc Phiên Bản 2026

- **Runtime Node:** Node **22 LTS (hoặc 24)** — thay cho Node 20 trong `DOC-09` (Node 20 đã EOL từ 30/04/2026). Dùng `pnpm` workspace.
- **Frontend (`apps/web/`):** Next.js **15** (App Router) + React **19** + **Tailwind CSS v4** CSS-first (`@import "tailwindcss";` + `@theme inline` trong `src/app/globals.css`) + shadcn/ui. **CẤM** tạo `tailwind.config.js` / `tailwind.config.ts` kiểu v3.
- **Backend Core (`apps/api/`):** **NestJS 12.x** (TypeScript `strict: true`) + Prisma (`apps/api/prisma/schema.prisma`).
- **AI Service (`apps/ai/`):** FastAPI (Python 3.11+) + `ruff` + `pytest`.
- **GPU Worker (`apps/vton-worker/`):** `FASHN VTON v1.5` (`972M`, `concurrency=1`, `BRPOP vton:jobs`, `torch.cuda.empty_cache()`, timeout `90s`; `bf16` trên Ampere+, tự chuyển `fp32` trên T4/Turing).
- **Data & Infra (`infra/`):** PostgreSQL 16 + `pgvector`, Redis 7 (`--requirepass`, chỉ bind `127.0.0.1:6379`).
- **Object Storage:** **RustFS** (`rustfs/rustfs`, Apache-2.0, cổng `9000/9001`). **CẤM** dùng `minio/minio` (đã archived ngày 25/04/2026).
- **Reverse Proxy:** **Caddy 2** (`caddy:2-alpine` mới `>= 2.11.9`), bắt buộc `flush_interval -1` cho các tuyến SSE.
- **Thanh toán VietQR / SePay:** Dùng VietQR Quicklink SVG-first (`https://img.vietqr.io/image/{BANK}-{ACC}-compact2.svg?...`) hoặc thư viện offline `vietqr >= 1.2.0`. **CẤM** gọi `POST https://api.vietqr.io/v2/generate` (ngừng hỗ trợ từ 01/01/2027).
- **AI 100% mã nguồn mở tự host:** **0 API key** thương mại ngoài (CẤM Gemini/OpenAI/Anthropic/FASHN SaaS); KHÔNG thêm cột `cost_estimate_usd`.

## 2. Luật Bất Biến (Invariants — Không Ngoại Lệ)

1. **Multi-tenant FORCE RLS:** Runtime `DATABASE_URL` BẮT BUỘC dùng role `app_user` (`NOBYPASSRLS`, `29/33` bảng bật `FORCE RLS`). Mọi truy vấn theo tenant PHẢI chạy trong `PrismaTenantService.runInTenant(tenantId, fn)` (`prisma.$transaction` + `SELECT set_config('app.tenant_id', ${tenantId}, true)`). **CẤM** dùng `SET app.tenant_id` cấp session.
2. **SePay Webhook:** Giữ nguyên raw body (`express.raw`) riêng cho `POST /api/v1/webhooks/sepay`, xác thực `HMAC-SHA256` (`X-SePay-Signature` + `X-SePay-Timestamp`) hoặc `Authorization: Apikey`, chống trùng lặp qua `UNIQUE(sepay_tx_id)` và luôn trả HTTP `200 {"success": true}` trong `<= 30s`.
3. **Chống gian lận hành vi (`BR-BEH-01`):** CẤM nhận `eventType='PURCHASE'` từ client; chỉ server ghi `PURCHASE` khi thanh toán xác nhận.
4. **Bảo mật nội bộ AI:** Mọi endpoint `/internal/*` (trừ `/internal/health`) BẮT BUỘC kiểm tra header `X-Internal-Key` + `X-Tenant-Id` (UUID hợp lệ).
5. **Đo lường AI:** Chỉ duy nhất **01 bảng `ai_usage_logs`** (`model_name`, `tokens_generated`, `compute_ms`, `gpu_seconds`, `vram_peak_mb`, `status`).
6. **Xác nhận người dùng & Pháp lý VN 2026:** AI Stylist CHỈ thêm giỏ hàng sau khi khách bấm nút xác nhận (`BR-AI-03`). Luôn tuân thủ đủ **03 Consent UI** (`BEHAVIOR_SESSION`, `AR_CAMERA_LOCAL`, `VTON_PHOTO_TEMP` — không tích sẵn) và gắn nhãn *"Ảnh mô phỏng tạo bởi AI"* (Luật `91/2025/QH15`, NĐ `356/2025/NĐ-CP`, Luật `134/2025/QH15`).

## 3. Phạm Vi Áp Dụng Project Skills

- **Backend Skills (`nestjs`, `nestjs-feature`, `nestjs-testing`, `nestjs-production`):** Nếu đặt tại `.agents/skills/` ở gốc repo, **CHỈ áp dụng khi sửa `apps/api/**`** — KHÔNG áp dụng cho `apps/web/**` hay `apps/ai/**`. **CẤM** dùng `nestjs-data` (dự án dùng Prisma + PG16 FORCE RLS + `runInTenant()`) và **CẤM** dùng `nestjs-auth` (giữ JWT 15p + Refresh HttpOnly 7d + `tenant_members` RBAC + SePay raw-body HMAC theo `DOC-08`/`DOC-10`).
- **Frontend Skills (trong `apps/web/`):** `frontend-design`, `vercel-react-best-practices`, `web-design-guidelines`, `tailwind-design-system` — CHỈ áp dụng khi sửa `apps/web/**`. KHÔNG cài/dùng `UI UX Pro Max`.

## 4. Quy Tắc Phạm Vi & Chống Xung Đột

- CHỈ tạo/sửa file bên trong thư mục được chỉ định ở prompt giao việc (xem `docs/ai-context/TEAM_OWNERSHIP.md`).
- **CẤM** tự ý sửa các tệp điểm nóng nếu prompt không cấp phép tường minh:
  - `apps/api/prisma/schema.prisma`, `infra/sql/*`
  - `apps/api/src/app.module.ts`, `apps/api/src/main.ts`
  - `packages/contracts/*`
  - `apps/web/src/app/globals.css`, `package.json` gốc & từng app
- KHÔNG để lại dữ liệu mock giả mạo, mã chết, secret cứng hoặc comment thừa. KHÔNG đọc `docs/reference/*.docx` trừ khi thật sự cần tra cứu chi tiết chưa có trong `docs/ai-context/`.

## 5. Definition of Done (DoD)

Trước khi báo hoàn thành bất kỳ tác vụ nào, BẮT BUỘC tự chạy và đảm bảo PASS 100% cho package vừa sửa:
- `apps/api`: `pnpm --filter @kltn/api prisma:validate && pnpm --filter @kltn/api typecheck && pnpm --filter @kltn/api lint && pnpm --filter @kltn/api test`
- `apps/web`: `pnpm --filter @kltn/web typecheck && pnpm --filter @kltn/web lint && pnpm --filter @kltn/web build`
- `apps/ai`: `ruff check . && pytest` (trong `apps/ai/`)
