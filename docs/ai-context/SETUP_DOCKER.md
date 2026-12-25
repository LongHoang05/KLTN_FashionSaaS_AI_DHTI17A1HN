# Hướng Dẫn Dựng Môi Trường Docker — DOC-09 v1.0 (MVP 04 Tuần)

## 1. Lưu ý quan trọng 2026
- **Thay thế MinIO bằng RustFS:** Kho mã nguồn mở MinIO đã lưu trữ (`archived`) ngày 25/04/2026 và ngừng phát hành Docker image cộng đồng (`minio/minio`). Gói này dùng **RustFS** (`rustfs/rustfs`, Apache-2.0, cùng cổng `9000`/`9001`). Nếu bind-mount thư mục host vào `/data` và `/logs`, hãy cấp quyền `chown -R 10001:10001` cho thư mục host (dùng named volumes trong file mặc định thì không cần thao tác tay).
- **Caddy 2 Image:** Nên `docker compose pull caddy` để nhận bản Alpine mới đã vá lỗ hổng `zlib` (`CVE-2026-22184` trên bản `2.11.2-alpine` cũ).
- **FASHN VTON v1.5 trên GPU T4 Colab/Kaggle:** Weights lưu dạng `bfloat16`; chạy native `bf16` trên Ampere+ (RTX 30xx/40xx, L4, A100), nhưng trên GPU Turing như **T4** sẽ tự chuyển `float32` (tốn VRAM/chậm hơn).

## 2. Khởi chạy Profile B (Khuyến nghị Laptop < 8 GB VRAM / Demo an toàn)
```bash
cp .env.example .env      # Điền mật khẩu ngẫu nhiên mạnh
docker compose up -d      # Khởi động Caddy + PG16 + Redis + RustFS + Ollama + API + Web + AI
docker exec -it fashion_ollama ollama pull qwen2.5:3b-instruct-q4_K_M
bash scripts/init_storage_buckets.sh
```
Sau đó chạy 3 bước DB từ gói `08_DB_Package_Prisma_SQL_Seed_v1.0.zip` (`prisma db push` → `001_init...sql` → `002_seed...sql` → `003_rls...test.sql`).

## 3. Khởi chạy Profile A (Máy trạm / Laptop GPU RTX >= 8 GB VRAM)
```bash
docker compose -f docker-compose.yml -f docker-compose.gpu-override.yml --profile gpu-local up -d
docker exec -it fashion_ollama ollama pull qwen2.5:7b-instruct-q4_K_M
```

## 4. Checklist bảo mật khi nối Colab/Kaggle Worker từ xa
1. **KHÔNG BAO GIỜ** mở cổng `6379` (Redis) trần ra `0.0.0.0` hoặc tắt `--requirepass`.
2. Cài **Tailscale** (hoặc Redis TLS proxy) để Notebook Colab kết nối nội bộ về `REDIS_URL=redis://:PW@<tailscale-ip>:6379/0`.
3. Notebook Worker chỉ được cấp `REDIS_URL` và **Signed URL** từ NestJS/FastAPI (không cấp `DATABASE_URL` admin hay `X_INTERNAL_KEY`).
