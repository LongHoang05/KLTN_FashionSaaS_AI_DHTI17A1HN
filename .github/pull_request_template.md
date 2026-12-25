## Thông tin Pull Request

- **Mã yêu cầu (`FR` / `UC` / `SCR` / `TC`):** `...`
- **Tóm tắt thay đổi:** `...`

## Checklist Bắt Buộc Trước Khi Review

- [ ] Đã ghi rõ mã `FR / UC / SCR` liên quan trong tiêu đề và mô tả PR.
- [ ] **Kiểm soát tệp điểm nóng:**
  - [ ] PR này **KHÔNG** chạm tệp điểm nóng (`schema.prisma`, `infra/sql/*`, `app.module.ts`, `main.ts`, `packages/contracts/*`, `globals.css`, `package.json`), **HOẶC**
  - [ ] Có chạm tệp điểm nóng và đã thống nhất trước với người giữ khóa (`CODEOWNERS`).
- [ ] Đã đính kèm **screenshot UI** (desktop + mobile `375px`, nếu có thay đổi `apps/web`) hoặc **log chạy test / typecheck / lint thật**.
- [ ] Xác nhận **0 secret / không commit tệp `.env` thật** và **0 API key AI thương mại ngoài** (Gemini / OpenAI / Anthropic / FASHN SaaS).
- [ ] Xác nhận **KHÔNG gọi `POST https://api.vietqr.io/v2/generate`** (chỉ dùng VietQR Quicklink SVG-first hoặc `vietqr >= 1.2.0` offline).
- [ ] Xác nhận **KHÔNG dùng `minio/minio`** (dùng `rustfs/rustfs`).
- [ ] Nếu truy vấn DB theo tenant: đã bọc trong `PrismaTenantService.runInTenant()` (`SET LOCAL`, cấm `SET` cấp session).
- [ ] Nếu thay đổi UI: dùng semantic token trong `DESIGN.md`, đủ 4 trạng thái UX & tôn trọng 3 Consent AI / nhãn AI.

## Bằng chứng kiểm thử / Screenshot

```text
# Dán log typecheck / lint / test hoặc chèn ảnh chụp màn hình tại đây
```
