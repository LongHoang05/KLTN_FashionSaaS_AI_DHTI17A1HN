# Gói CSDL Vật Lý — BA-DOC-08 v1.0 (PostgreSQL 16+ / Prisma)

Bao gồm đầy đủ tệp chạy ngay cho dự án **Nền tảng SaaS Thời trang Multi-Tenant tích hợp AI tự host (MVP 04 tuần)**:

1. `schema.prisma` — 20 Enum + 33 Model Prisma (đồng bộ 100% BA-DOC-02..07).
2. `001_init_rls_pgvector_checks.sql` — Extensions (`pgcrypto`, `vector`, `pg_trgm`, `unaccent`), `CHECK` constraints, `HNSW` (512d & 1024d), `GIN` (`tsvector`), trigger cập nhật `search_tsv`/`tsv`, `FORCE ROW LEVEL SECURITY` (29 bảng), hàm `resolve_order_by_payment_ref` (`SECURITY DEFINER`) và role `app_user` (`NOBYPASSRLS`).
3. `002_seed_shop_a_b.sql` — Dữ liệu mẫu 2 cửa hàng `urban-basic` (Shop A) và `street-vibe` (Shop B).
4. `003_rls_cross_tenant_test.sql` — Kịch bản kiểm chứng cô lập chéo `TC-TEN-01`.

## Thứ tự khởi tạo nhanh (Docker PostgreSQL 16 + pgvector)
```bash
# 1. Tạo bảng từ Prisma (bằng MIGRATION_DATABASE_URL / owner role)
npx prisma db push --schema=prisma/schema.prisma

# 2. Áp ràng buộc CHECK, HNSW, GIN, Trigger, RLS & tạo app_user
psql "$MIGRATION_DATABASE_URL" -v ON_ERROR_STOP=1 -f sql/001_init_rls_pgvector_checks.sql

# 3. Nạp seed Shop A & Shop B (chỉ môi trường dev/demo)
psql "$MIGRATION_DATABASE_URL" -v ON_ERROR_STOP=1 -f sql/002_seed_shop_a_b.sql

# 4. Đổi mật khẩu role app_user và chạy test cô lập bằng APP_DATABASE_URL
psql "$APP_DATABASE_URL" -v ON_ERROR_STOP=1 -f sql/003_rls_cross_tenant_test.sql
```
> **Quan trọng:** Trong `.env` production/runtime của NestJS và FastAPI, `DATABASE_URL` **BẮT BUỘC** dùng role `app_user` (không bypass RLS) và mọi truy vấn nghiệp vụ phải bọc trong `prisma.$transaction` kèm `SET LOCAL app.tenant_id = '<uuid>'`.
