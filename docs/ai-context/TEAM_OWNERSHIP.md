# Phân Công Sở Hữu & Khóa Tệp Điểm Nóng (Nguồn: `RTM v1.1`)

Nguồn sự thật duy nhất: `docs/reference/07_Ma_Tran_Truy_Vet_Yeu_Cau_RTM_SaaS_Thoi_Trang_v1.1.xlsx` (Sheet `08_Phan_Cong_Thanh_Vien`).

## 1. Bảng Cân Bằng Khối Lượng 03 Thành Viên

| Thành viên | Tổng FR (`M / S / C`) | Giờ FR + Phi-FR = Tổng (%) | Bảng DB | SCR chính | Test Case (8/8/8) | Nhánh Git |
| :--- | :--- | :--- | :---: | :--- | :--- | :--- |
| **Nguyễn Hoàng Long** (Nhóm trưởng) | **38 FR** (`29 Must / 8 Should / 1 Could`) | `98,0h + 36,0h = 134,0h` (**33,5%**) | **14** | **5 SCR:** `SCR-01, 02, 15, 17, 19` | `TC-AUTH-01/02`, `TC-TEN-01/02`, `TC-ORD-01`, `TC-PAY-01/02/03` | `feat/long-*` |
| **Trương Huy Đồng** | **38 FR** (`30 Must / 7 Should / 1 Could`) | `96,0h + 36,0h = 132,0h` (**33,0%**) | **8** | **11 SCR:** `SCR-03..06, 08, 09, 11, 13, 14, 16, 18` | `TC-TEN-03`, `TC-CAT-01`, `TC-COUP-01`, `TC-ORD-02/03`, `TC-AR-01/02`, `TC-BEH-01` | `feat/dong-*` |
| **Nguyễn Đức Linh** | **29 FR** (`15 Must / 13 Should / 1 Could`) | `89,5h + 44,0h = 133,5h` (**33,4%**) | **11** | **4 SCR:** `SCR-07, 10, 12, 20` | `TC-CAT-02`, `TC-MED-01/02`, `TC-AI-01/02`, `TC-VTON-01/02`, `TC-BEH-02` + Dataset + `ABL-01..04` | `feat/linh-*` |

## 2. Phân Vùng Thư Mục Mã Nguồn & 33 Bảng CSDL

- **Nguyễn Hoàng Long (`@LongHoang05`):**
  - **Code:** `apps/api/src/{auth,tenants,orders,inventory,payments,common,health}/`, `infra/`, `.github/`.
  - **14 bảng DB:** `plans`, `tenants`, `users`, `tenant_members`, `refresh_tokens`, `subscriptions`, `audit_logs`, `orders`, `order_items`, `order_status_histories`, `exchange_requests`, `stock_reservations`, `inventory_transactions`, `payment_transactions`.
- **Trương Huy Đồng (`@Dongg-dev`):**
  - **Code:** `apps/web/` (nền tảng UI Kit, Storefront `SCR-03..06, 08, 09`, Dashboard `SCR-11, 13, 14, 16`, Super Admin `SCR-18`), `apps/api/src/{store,catalog,coupons,platform}/`.
  - **8 bảng DB:** `consent_logs`, `categories`, `products`, `product_variants`, `product_images`, `carts`, `cart_items`, `coupons`.
- **Nguyễn Đức Linh (`@vitcon216`):**
  - **Code:** `apps/ai/`, `apps/vton-worker/`, `dataset/`, cùng các UI chuyên biệt AI (`SCR-07` AI Stylist Drawer, `SCR-10` VTON, `SCR-12` Insights, `SCR-20` AI Logs — phối hợp review với Đồng).
  - **11 bảng DB:** `product_embeddings`, `knowledge_documents`, `knowledge_chunks`, `chat_sessions`, `chat_messages`, `vton_jobs`, `user_events`, `product_interest_scores`, `style_clusters`, `merchant_ai_insights`, `ai_usage_logs`.

## 3. Khóa Tệp Điểm Nóng (Hotspot Files — Tránh Merge Conflict)

| Tệp / Thư mục điểm nóng | Người giữ khóa (Approver) | Quy tắc chỉnh sửa |
| :--- | :--- | :--- |
| `apps/api/prisma/schema.prisma`, `infra/sql/*` | Nguyễn Hoàng Long | Không tự sửa trong PR tính năng; mở PR riêng có review cả nhóm |
| `packages/contracts/*` | Nguyễn Hoàng Long + Đồng/Linh liên quan | Cập nhật `openapi-*.yaml` / `sse-events.d.ts` TRƯỚC khi đổi payload code |
| `apps/api/src/app.module.ts`, `apps/api/src/main.ts` | Nguyễn Hoàng Long | Đã import sẵn 9 module rỗng từ Phase 0 — không cần sửa trong Sprint |
| `apps/web/src/app/globals.css`, `DESIGN.md` | Trương Huy Đồng | Giữ ổn định semantic tokens Tailwind v4; chỉ sửa khi thống nhất UI Kit |
| `package.json` (gốc & từng app), `pnpm-lock.yaml` | Nguyễn Hoàng Long (gốc/api), Đồng (web) | Thông báo nhóm trước khi thêm dependency mới; không đổi phiên bản nền tảng |
| `infra/docker-compose.yml`, `infra/Caddyfile`, `.github/*` | Nguyễn Hoàng Long | Chỉ thay đổi qua PR hạ tầng riêng, kiểm thử Docker trước khi merge |
