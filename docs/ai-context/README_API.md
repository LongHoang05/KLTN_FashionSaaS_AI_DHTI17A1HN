# Gói Hợp Đồng API & SSE — DOC-10 v1.0

1. `openapi-public.yaml` — OpenAPI 3.1.0 cho NestJS Core (`/api/v1/*`), đồng bộ 36 UC / 20 SCR.
2. `openapi-internal-ai.yaml` — OpenAPI 3.1.0 nội bộ FastAPI (`/internal/*`, bảo vệ bởi `X-Internal-Key`).
3. `sse-events.d.ts` — Kiểu TypeScript dùng chung cho Error Envelope & 03 luồng SSE (VietQR, Stylist, VTON).
4. `sepay-webhook.sample.json` — Payload mẫu chuẩn SePay (`id`, `code`, `transferType`, `transferAmount`, ...).
5. `curl_smoke_tests.sh` — Script smoke test nhanh health, SePay `401/200` và SSE `curl -N`.

## Sinh kiểu TypeScript tự động cho Next.js (TV2)
```bash
npx openapi-typescript openapi-public.yaml -o apps/web/src/types/api.d.ts
```

## Cảnh báo tích hợp 2026
- **VietQR:** KHÔNG gọi `POST https://api.vietqr.io/v2/generate` (ngừng hỗ trợ từ `01/01/2027`). Dùng Quicklink SVG-first `https://img.vietqr.io/image/{BANK}-{ACC}-compact2.svg?amount=...&addInfo=...&accountName=...` hoặc thư viện Node `vietqr >= 1.2.0` (`genQRCodeBase64()` offline).
- **SePay Webhook:** Bắt buộc giữ raw body (`express.raw()`), xác thực `HMAC-SHA256` (`X-SePay-Signature` + `X-SePay-Timestamp`) hoặc `Authorization: Apikey <KEY>`, trả HTTP `200`/`201` với đúng `{"success": true}` trong `<= 30s` kể cả khi `sepay_tx_id` trùng lặp.
