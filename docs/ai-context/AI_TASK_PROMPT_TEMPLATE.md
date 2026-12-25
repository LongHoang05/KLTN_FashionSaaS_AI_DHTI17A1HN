# Khuôn Prompt Giao Việc Cho AI Agent (Anti-Conflict Template)

Sao chép mẫu 5 mục bên dưới mỗi khi giao một tác vụ nhỏ cho AI (1 tác vụ = 1 nhánh = 1 PR gọn):

```text
[MÃ VIỆC]
- Mã FR / UC / SCR / TC: (vd: FR-PAY-003, UC-21, SCR-06, TC-PAY-01)
- Phụ trách & Nhánh Git: (vd: Nguyễn Hoàng Long | feat/long-sepay-webhook)
- Mục tiêu ngắn gọn (1–2 câu): ...

[NGUỒN HỢP ĐỒNG]
- Đọc bắt buộc: AGENTS.md
- Hợp đồng / Đặc tả liên quan:
  - (vd: packages/contracts/openapi-public.yaml -> POST /webhooks/sepay)
  - (vd: packages/contracts/sse-events.d.ts -> PaymentSseEvent)
  - (vd: DESIGN.md + docs/ai-context/wireframes/image6.png nếu làm UI)
  - (vd: docs/ai-context/AI_RULES_SHORT.md nếu làm AI/ML)

[CHỈ ĐƯỢC SỬA / TẠO]
- Liệt kê rõ danh sách thư mục/tệp được phép chạm:
  - (vd: apps/api/src/payments/**)
  - (vd: apps/api/src/payments/*.spec.ts)

[CẤM CHẠM]
- Toàn bộ tệp điểm nóng ngoài danh sách trên:
  - apps/api/prisma/schema.prisma, infra/sql/*
  - apps/api/src/app.module.ts, apps/api/src/main.ts
  - packages/contracts/*
  - apps/web/src/app/globals.css, package.json
- Các module/thư mục của 2 thành viên còn lại.
- Không thêm mock dữ liệu giả vào production path, không thêm API key AI ngoài.

[TIÊU CHÍ DONE]
1. Đáp ứng đúng hợp đồng OpenAPI / SSE / 4 trạng thái UX (nếu UI) / RLS `runInTenant()` (nếu DB).
2. Có unit/integration test kiểm chứng case chính + case lỗi/biên.
3. Tự chạy và báo kết quả thật: typecheck, lint, test của package vừa sửa (0 lỗi).
```
