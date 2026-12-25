# FASHN VTON v1.5 GPU Worker (`apps/vton-worker`)

Worker bất đồng bộ chạy mô hình thử đồ ảo mã nguồn mở tự host **FASHN VTON v1.5** (`972M` tham số, kiến trúc MMDiT, độ phân giải đầu ra `576×864`), phục vụ `UC-29..31` / `SCR-10`.

## Quy tắc vận hành bắt buộc (DOC-09 / BA-DOC-05)

- **Queue & Concurrency:** Dùng `BRPOP vton:jobs` trên Redis 7 với **`VTON_CONCURRENCY=1`** (tuần tự từng job để tránh tranh chấp VRAM).
- **Giải phóng VRAM:** Gọi `torch.cuda.empty_cache()` sau mỗi job (kể cả khi thành công, thất bại hoặc timeout).
- **Timeout & Hoàn Quota:** Giới hạn cứng `VTON_TIMEOUT_SECONDS=90`. Khi gặp `CUDA OOM`, lỗi inference hoặc quá `90s`, worker cập nhật trạng thái `FAILED` / `TIMEOUT`, phát sự kiện SSE `failed` kèm **`quotaRefunded: true`** và **`fallbackToAr: true`** (không trừ quota GPU của tenant).
- **Chính xác số học GPU (`bf16` vs `fp32`):**
  - Trọng số `FASHN VTON v1.5` lưu ở định dạng `bfloat16`.
  - Trên GPU **Ampere trở lên** (RTX 30xx/40xx, L4, A100 — *Profile A*): chạy native `bf16` tối ưu tốc độ và VRAM.
  - Trên GPU **Turing / T4** (Colab/Kaggle — *Profile B*): `bfloat16` không hỗ trợ native trên nhân Tensor Turing nên pipeline tự chuyển sang **`float32` (`fp32`)** (tốn VRAM và chậm hơn — cần giữ `concurrency=1` và timeout `90s`).
- **Quyền riêng tư & Nhãn AI (Luật 134/2025/QH15 & 91/2025/QH15):**
  - Ảnh đầu vào/đầu ra chỉ lưu tạm trong bucket `fashion-tryon-temp` với **TTL tối đa 24 giờ** (Signed URL 1 giờ); hỗ trợ xóa ngay qua `[Xóa ảnh ngay]`.
  - Mọi ảnh kết quả phải gắn nhãn *"Ảnh mô phỏng tạo bởi AI"*.
- **Bảo mật kết nối Colab/Kaggle (Profile B):**
  - **CẤM** mở cổng Redis `6379` ra `0.0.0.0` hoặc tắt `--requirepass`.
  - Kết nối qua **Tailscale** hoặc Redis TLS proxy; worker chỉ được cấp `REDIS_URL` và Signed URL (KHÔNG cấp `DATABASE_URL` admin hay `X_INTERNAL_KEY`).
