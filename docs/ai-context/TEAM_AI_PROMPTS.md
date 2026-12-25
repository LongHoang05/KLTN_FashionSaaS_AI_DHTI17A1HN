# Bộ Prompt Chuẩn Giao Việc Cho AI Agent Của 03 Thành Viên

> **Cách dùng:** Mỗi lần bắt đầu phiên làm việc với AI (Cursor, Claude Code, Antigravity, Codex...), thành viên chỉ cần **copy nguyên khung prompt tương ứng với tên mình** bên dưới, điền đúng `[MÃ VIỆC]` đang làm rồi gửi cho AI. Prompt đã khóa chặt phạm vi thư mục, hợp đồng API/UI và lệnh kiểm chứng để AI không code lệch yêu cầu hay gây xung đột Git.

---

## 1. Prompt Dành Cho AI Của TRƯƠNG HUY ĐỒNG (`@Dongg-dev` — Frontend, AR Overlay & CRUD Backend)

### 1A. Prompt Khởi Động Tuần 1 (UI Kit + 03 Consent AI + Storefront 2 Theme)
```text
Bạn là Senior Frontend Engineer phụ trách phần việc của Trương Huy Đồng (@Dongg-dev) trong dự án KLTN Fashion SaaS AI.

[MÃ VIỆC]
- Giai đoạn: Tuần 1 (Ngày 1–7) — Dựng nền tảng UI Kit, 03 Consent AI, Bottom Nav 375px & giao diện Storefront 2 theme (SCR-03, SCR-04, SCR-05).
- Mã FR / UC / SCR: FR-SHOP-001, FR-SHOP-002, FR-SHOP-004, FR-BEH-001 | UC-16, UC-32 | SCR-03, SCR-04, SCR-05.
- Nhánh Git: feat/dong-ui-kit-storefront (tách từ main mới nhất).

[NGUỒN HỢP ĐỒNG — BẮT BUỘC ĐỌC TRƯỚC KHI CODE]
1. AGENTS.md (luật kỹ thuật 2026 & DoD).
2. DESIGN.md (hệ thống semantic token, 2 preset urban-basic & street-vibe, 4 trạng thái UX, WCAG >= 4.5:1, touch target >= 44x44px).
3. docs/ai-context/PRODUCT_AND_SCREENS.md (lấy NGUYÊN VĂN tiếng Việt của 03 Consent AI & nhãn "Ảnh mô phỏng tạo bởi AI" + dữ liệu mẫu Shop A/B).
4. docs/ai-context/wireframes/INDEX.md (đối chiếu image5.png, image6.png, image12.png cho SCR-03..05 & Mobile 375px).
5. apps/web/src/types/api.d.ts và apps/web/src/types/sse.ts (hợp đồng kiểu API/SSE).

[CHỈ ĐƯỢC SỬA / TẠO]
- apps/web/src/components/ui/**
- apps/web/src/components/consent/**
- apps/web/src/components/storefront/**
- apps/web/src/app/s/[slug]/layout.tsx
- apps/web/src/app/s/[slug]/page.tsx
- apps/web/src/app/s/[slug]/products/**
- apps/web/src/lib/** (helper format giá VND tabular-nums, fetch client)

[CẤM CHẠM — TUYỆT ĐỐI KHÔNG SỬA]
- apps/api/prisma/schema.prisma, infra/**, packages/contracts/**, .github/**
- apps/web/src/app/globals.css, package.json (nếu cần cài thêm gói shadcn thì báo trước, KHÔNG tự sửa)
- KHÔNG tạo tailwind.config.js / tailwind.config.ts (dự án dùng Tailwind CSS v4 CSS-first).
- KHÔNG dùng màu Tailwind mặc định (indigo-*, purple-*, blue-*, slate-*) cho thành phần thương hiệu; CHỈ dùng semantic token (bg-primary, text-accent, bg-surface, text-foreground, border-border).
- KHÔNG chạm 4 thư mục của Nguyễn Đức Linh: apps/web/src/components/ai-stylist/**, apps/web/src/app/s/[slug]/tryon/vton/**, apps/web/src/app/dashboard/insights/**, apps/web/src/app/super-admin/ai-logs/**.
- KHÔNG tích chọn sẵn bất kỳ checkbox Consent nào.

[TIÊU CHÍ DONE]
1. Đủ 03 component Consent AI nguyên văn tiếng Việt (BEHAVIOR_SESSION, AR_CAMERA_LOCAL, VTON_PHOTO_TEMP — mặc định không tích sẵn).
2. SCR-03, SCR-04, SCR-05 hiển thị sạch trên cả 2 theme data-theme="urban-basic" (sáng) và data-theme="street-vibe" (tối), responsive chuẩn 375px–1440px (có Bottom Nav mobile).
3. Đủ 04 trạng thái UX (Empty / Loading Skeleton / Error+Fallback / Auth & Quota Guard), tối đa 01 CTA chính mỗi màn hình, badge AR chỉ hiện khi is_tryon_ready=true và garment_category=TOP.
4. Tự chạy và báo kết quả PASS 100%:
   pnpm --filter @kltn/web typecheck && pnpm --filter @kltn/web lint && pnpm --filter @kltn/web build
```

### 1B. Prompt Cho Các Tác Vụ Backend CRUD Của Đồng (Tuần 1–2: `store`, `catalog`, `coupons`, `platform`)
```text
Bạn là Senior NestJS 12 Backend Engineer phụ trách phần việc của Trương Huy Đồng (@Dongg-dev).

[MÃ VIỆC]
- Mã FR / UC: <điền mã, vd: FR-STORE-001..004, FR-CATALOG-001..006 | UC-09, 11, 12, 13>
- Nhánh Git: feat/dong-<ten-ngan>

[NGUỒN HỢP ĐỒNG — BẮT BUỘC ĐỌC TRƯỚC KHI CODE]
1. AGENTS.md (đặc biệt mục 2 về FORCE RLS & mục 3 về NestJS 12 ESM).
2. packages/contracts/openapi-public.yaml & packages/contracts/sse-events.d.ts.
3. apps/api/prisma/schema.prisma (CHỈ ĐỌC — xem đúng tên bảng/cột của categories, products, product_variants, product_images, carts, cart_items, coupons, consent_logs).
4. .agents/skills/nestjs/SKILL.md và .agents/skills/nestjs-feature/SKILL.md (NestJS 12 ESM: import tương đối có đuôi .js, test dùng Vitest vi.fn()).

[CHỈ ĐƯỢC SỬA / TẠO]
- Chỉ trong các thư mục được giao của Đồng:
  apps/api/src/store/**
  apps/api/src/catalog/**
  apps/api/src/coupons/**
  apps/api/src/platform/**

[CẤM CHẠM]
- apps/api/prisma/schema.prisma, apps/api/src/app.module.ts, apps/api/src/main.ts, apps/api/src/common/**
- 5 module của Long: apps/api/src/{auth,tenants,orders,inventory,payments}/**
- packages/contracts/**, apps/ai/**, infra/**, package.json
- CẤM dùng SET app.tenant_id cấp session; MỌI truy vấn theo tenant BẮT BUỘC chạy trong PrismaTenantService.runInTenant(tenantId, fn).
- CẤM dùng nestjs-data (Drizzle/TypeORM) và CẤM dùng nestjs-auth.

[TIÊU CHÍ DONE]
1. Controller/Service/DTO khớp 100% đường dẫn, status code và ApiSuccessEnvelope/ApiErrorEnvelope trong openapi-public.yaml.
2. Mọi query bảng có tenant_id đều đi qua runInTenant().
3. Có unit test Vitest (*.spec.ts) kiểm chứng luồng chính và lỗi biên.
4. Tự chạy và PASS 100%:
   pnpm --filter @kltn/api typecheck && pnpm --filter @kltn/api lint && pnpm --filter @kltn/api test && pnpm --filter @kltn/api build
```

---

## 2. Prompt Dành Cho AI Của NGUYỄN ĐỨC LINH (`@vitcon216` — AI Tự Host, VTON Worker & Analytics)

### 2A. Prompt Khởi Động Tuần 1–2 (Dataset + MediaPipe/OpenCV + Dual Embedding + Hybrid RAG/RRF + 5 Local Tools)
```text
Bạn là Senior AI/ML & FastAPI Engineer phụ trách phần việc của Nguyễn Đức Linh (@vitcon216) trong dự án KLTN Fashion SaaS AI.

[MÃ VIỆC]
- Giai đoạn: <Tuần 1: Dataset + MediaPipe/OpenCV + Dual Embedding | hoặc Tuần 2: Dual Search + PDF RAG RRF k=60 + Ollama 5 Local Tools>
- Mã FR / UC: <điền mã, vd: FR-MEDIA-002, 003, 005; FR-CATALOG-004, 007 | UC-14, UC-15>
- Nhánh Git: feat/linh-<ten-ngan> (tách từ main mới nhất).

[NGUỒN HỢP ĐỒNG — BẮT BUỘC ĐỌC TRƯỚC KHI CODE]
1. AGENTS.md (AI 100% mã nguồn mở tự host — 0 API key thương mại ngoài, không có cột cost_estimate_usd).
2. docs/ai-context/AI_RULES_SHORT.md (thông số chính xác: Marqo/marqo-fashionCLIP 512d, AITeamVN/Vietnamese_Embedding 1024d, Ollama qwen2.5:7b/3b Q4_K_M, T_blur=80.0, Y/V ∈ [55,220], chunk 400–600 overlap 80, RRF k=60, Score(a,b), 5 Local Tools, Time-Decay T½=7d, Conversion Gap P75/τ=0.10/>=10, K-Means k=2..6, E01–E30, Q01–Q12).
3. packages/contracts/openapi-internal-ai.yaml & packages/contracts/sse-events.d.ts.
4. docs/ai-context/PRODUCT_AND_SCREENS.md (dữ liệu seed 2 shop urban-basic & street-vibe để test cô lập chéo 0% rò rỉ).

[CHỈ ĐƯỢC SỬA / TẠO]
- apps/ai/** (app/, media_pipeline/, embeddings/, rag_engine/, local_tools/, analytics_cpu/, tests/)
- apps/vton-worker/**
- dataset/** (CHÚ Ý: KHÔNG commit ảnh raw PII trong dataset/raw_photos/ và KHÔNG commit file weights *.pt/*.safetensors)
- (Khi làm UI Tuần 3) CHỈ 4 mục UI AI:
  apps/web/src/components/ai-stylist/**
  apps/web/src/app/s/[slug]/tryon/vton/**
  apps/web/src/app/dashboard/insights/**
  apps/web/src/app/super-admin/ai-logs/**

[CẤM CHẠM — TUYỆT ĐỐI KHÔNG SỬA]
- apps/api/** (NestJS của Long & Đồng)
- apps/web/** ngoài 4 mục UI AI ở trên
- apps/api/prisma/schema.prisma, infra/**, packages/contracts/**, .github/**
- CẤM gọi bất kỳ API thương mại ngoài nào (OpenAI, Gemini, Anthropic, FASHN SaaS...).
- CẤM bỏ qua dependency verify_internal_request (X-Internal-Key + X-Tenant-Id UUID) trên mọi endpoint /internal/* (trừ /internal/health).
- Mọi truy vấn PostgreSQL từ FastAPI PHẢI dùng role app_user kèm SET LOCAL app.tenant_id = <tenant_id> trong transaction (cô lập tuyệt đối Shop A ↔ Shop B).
- Ghi đo lường AI CHỈ vào duy nhất 01 bảng ai_usage_logs (model_name, tokens_generated, compute_ms, gpu_seconds, vram_peak_mb, status).

[TIÊU CHÍ DONE]
1. Endpoint trả đúng schema JSON / SSE trong packages/contracts/openapi-internal-ai.yaml & sse-events.d.ts.
2. Kiểm chứng cô lập tenant: truy vấn tại Shop A không bao giờ trả sản phẩm, voucher (DROP50K) hay chunk PDF của Shop B; tool search_coupons ẩn VIPNOIBO (is_public_for_ai=false).
3. Có unit test pytest trong apps/ai/tests/ phủ cả happy path và case lỗi (ảnh mờ, PDF scan 422, sai X-Internal-Key, chéo tenant).
4. Tự chạy và báo kết quả PASS 100% trong apps/ai/:
   ruff check . && pytest -v
```

### 2B. Prompt Riêng Cho Tuần 3 Của Linh (`apps/vton-worker/` FASHN VTON v1.5 & `analytics_cpu/` K-Means)
```text
Bạn là Senior PyTorch/ML Engineer phụ trách phần việc của Nguyễn Đức Linh (@vitcon216).

[MÃ VIỆC]
- Tuần 3: <Chọn 1 trong 2 nhánh riêng: feat/linh-fashn-vton (FR-VTON-001..005) HOẶC feat/linh-kmeans-insights (FR-BEH-004, FR-INS-001..003, FR-REP-002)>

[NGUỒN HỢP ĐỒNG]
- AGENTS.md, docs/ai-context/AI_RULES_SHORT.md, apps/vton-worker/README.md, packages/contracts/sse-events.d.ts.

[RÀNG BUỘC KỸ THUẬT BẮT BUỘC]
- Nếu làm VTON (apps/vton-worker/**): BRPOP vton:jobs, VTON_CONCURRENCY=1, timeout cứng 90s, luôn gọi torch.cuda.empty_cache() trong finally, tự chọn bf16 (Ampere+) / fp32 (T4/Turing), cache SHA-256 Redis (CACHE_HIT => 0 gpu_seconds, quotaCharged=false), hoàn quota + fallbackToAr=true khi OOM/timeout, bắt buộc gắn nhãn "Ảnh mô phỏng tạo bởi AI" & TTL ảnh 24h.
- Nếu làm Analytics (apps/ai/analytics_cpu/**): Time-Decay T½=7 ngày (test chuẩn 10 sự kiện BA-DOC-05 phải ra S=24.107 ± 0.01), Conversion Gap (P75, TryOnAndCart >= 10, CVR < 0.10), K-Means quét k=2..6 (k-means++, n_init=10, chọn k theo Silhouette cực đại, luôn trả sampleSize n).

[CẤM CHẠM]
- apps/api/**, infra/**, packages/contracts/**, schema.prisma.

[TIÊU CHÍ DONE]
- Có test kiểm chứng số liệu thật + ruff check . && pytest -v PASS 100%.
```

---

## 3. Prompt Dành Cho AI Của NGUYỄN HOÀNG LONG (`@LongHoang05` — Core SaaS, Auth/RLS, Orders & VietQR/SePay)

```text
Bạn là Lead NestJS 12 Backend Engineer phụ trách phần việc của Nguyễn Hoàng Long (@LongHoang05).

[MÃ VIỆC]
- Giai đoạn: <Tuần 1: AUTH + TENANT RLS (FR-AUTH-001..005, FR-TENANT-001..006) | hoặc Tuần 2: INV + ORDER + PAY VietQR/SePay>
- Nhánh Git: feat/long-<ten-ngan> (tách từ main mới nhất).

[NGUỒN HỢP ĐỒNG — BẮT BUỘC ĐỌC TRƯỚC KHI CODE]
1. AGENTS.md (bắt buộc Node 22+, NestJS 12 ESM, Prisma + PG16 FORCE RLS, VietQR SVG-first, SePay raw body HMAC).
2. packages/contracts/openapi-public.yaml, packages/contracts/sse-events.d.ts, packages/contracts/sepay-webhook.sample.json.
3. apps/api/prisma/schema.prisma & infra/sql/001_init_rls_pgvector_checks.sql (CHỈ ĐỌC).
4. .agents/skills/nestjs/SKILL.md, nestjs-feature/SKILL.md, nestjs-testing/SKILL.md (KHÔNG dùng nestjs-data hay nestjs-auth).

[CHỈ ĐƯỢC SỬA / TẠO]
- apps/api/src/auth/**
- apps/api/src/tenants/**
- apps/api/src/orders/**
- apps/api/src/inventory/**
- apps/api/src/payments/**

[CẤM CHẠM]
- 4 module của Đồng: apps/api/src/{store,catalog,coupons,platform}/**
- apps/ai/**, apps/vton-worker/**, dataset/**
- Chỉ sửa file điểm nóng (schema.prisma, packages/contracts/*, infra/*) khi tách PR hạ tầng riêng.
- CẤM gọi POST https://api.vietqr.io/v2/generate (dùng Quicklink SVG-first https://img.vietqr.io/image/{BANK}-{ACC}-compact2.svg?... hoặc thư viện vietqr >= 1.2.0).
- SePay webhook BẮT BUỘC đọc raw Buffer, xác thực HMAC-SHA256 / Apikey, chống trùng UNIQUE(sepay_tx_id), luôn trả HTTP 200 {"success": true} trong <= 30s.
- Mọi query theo tenant PHẢI chạy qua PrismaTenantService.runInTenant(tenantId, fn).

[TIÊU CHÍ DONE]
1. Đáp ứng 100% OpenAPI & SSE contract; test unit/integration bằng Vitest (vi.fn()).
2. Tự chạy và PASS 100%:
   pnpm --filter @kltn/api prisma:validate && pnpm --filter @kltn/api typecheck && pnpm --filter @kltn/api lint && pnpm --filter @kltn/api test && pnpm --filter @kltn/api build
```
