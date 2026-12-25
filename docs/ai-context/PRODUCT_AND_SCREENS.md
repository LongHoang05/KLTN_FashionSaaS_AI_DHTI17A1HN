# Sản Phẩm, 5 Vai Trò RBAC, 36 UC, 20 SCR, Dữ Liệu Seed & 3 Consent AI

Tổng hợp ngắn gọn từ `BA-DOC-03 v1.0`, `BA-DOC-05 v1.0`, `BA-DOC-06 v1.0` và `infra/sql/002_seed_shop_a_b.sql`.

## 1. 05 Vai Trò RBAC (và 02 Tác Nhân Hệ Thống)

| Vai trò | Phạm vi quyền cốt lõi | Giới hạn chính |
| :--- | :--- | :--- |
| **Guest** | Xem/lọc SP, tìm kiếm kép, hỏi AI Stylist công khai, thử AR Overlay, đăng ký tài khoản hoặc mở shop mới (`UC-01, 05, 16..18, 26, 28, 32`) | Rate-limit AI Stylist (15 câu/giờ); phải đăng nhập để đặt hàng, tra đơn hoặc gọi VTON |
| **Customer** | Kế thừa Guest + giỏ hàng DB, áp voucher, đặt hàng VietQR, tra đơn cá nhân, đổi size `<= 7d`, đầy đủ AI Stylist & FASHN VTON v1.5 | Chỉ thao tác dữ liệu cá nhân trong đúng 1 Tenant (chặn IDOR) |
| **Staff** | Xem sản phẩm/tồn kho, cập nhật tiến trình đơn, hỗ trợ hủy/đổi size, tiếp nhận chat chuyển tiếp theo quyền JSONB | Không sửa cấu hình shop, gói thuê bao hay phân quyền quản trị |
| **Tenant Admin** | Toàn quyền trong 1 shop: Theme JSONB, VietQR/SePay, Staff, danh mục, SP/SKU/size/MediaPipe, voucher, kho, đơn, PDF RAG, `merchant_ai_insights` | Cô lập cứng theo `tenant_id` qua PG16 `FORCE RLS` |
| **Super Admin** | Quản lý/tạm khóa Tenant, gói `FREE`/`PRO`, hạn mức compute/VRAM, giám sát Redis `vton:jobs` & `ai_usage_logs` | Không đọc chi tiết đơn/khách riêng của shop nếu không có `audit_logs` |
| *SePay / Cron* | **VietQR/SePay** (`<<external>>` duy nhất): gửi webhook thanh toán. **Cron/Redis Worker**: nhả kho TTL 15p (60s), xóa ảnh VTON TTL 24h (1h), chạy K-Means & `vton:jobs`. | SePay bắt buộc HMAC/Apikey + idempotent `sepay_tx_id` |

## 2. Danh Mục 36 Use Case (`UC-01..UC-36`)

- **Phân hệ 1 – SaaS, Multi-tenancy & RBAC (`UC-01..11`):**
  `UC-01` Đăng ký khách · `UC-02` Đăng nhập JWT & RBAC · `UC-03` Refresh & Đăng xuất · `UC-04` Hồ sơ cá nhân · `UC-05` Mở shop & khởi tạo Tenant tự động · `UC-06` Custom Domain (Could) · `UC-07` Giám sát Tenant/GPU/Redis · `UC-08` Quản lý gói/quota/tạm khóa Tenant · `UC-09` Cấu hình shop/Theme/VietQR · `UC-10` Quản lý & phân quyền Staff · `UC-11` Danh mục 2 cấp.
- **Phân hệ 2 – Catalog, MediaPipe, Storefront, Đơn & VietQR (`UC-12..24`):**
  `UC-12` Sản phẩm cha & trạng thái · `UC-13` Biến thể SKU & bảng size · `UC-14` Ảnh try-on & Dual Embedding (512d/1024d) · `UC-15` Kiểm định ảnh OpenCV (Laplacian, Y/V) & MediaPipe · `UC-16` Duyệt Storefront/lọc/PDP · `UC-17` Tìm kiếm kép & gợi ý phối đồ · `UC-18` Giỏ hàng & gộp giỏ · `UC-19` Voucher & cờ AI công khai · `UC-20` Đặt hàng, áp voucher & giữ tồn TTL 15p · `UC-21` VietQR động & Webhook SePay idempotent · `UC-22` Tiến trình đơn & theo dõi đơn · `UC-23` Hủy đơn, hoàn kho & đổi size (`<= 7d`) · `UC-24` Nhập/kiểm kê kho & cảnh báo tồn thấp.
- **Phân hệ 3 – AI Stylist & Hybrid Try-On (`UC-25..31`):**
  `UC-25` Quản lý PDF/MD tri thức RAG · `UC-26` AI Stylist (Ollama + Hybrid RAG/RRF) · `UC-27` 5 Local Tool Calling · `UC-28` AR Overlay Webcam cục bộ (Affine/Homography) · `UC-29` FASHN VTON v1.5 (Redis + SHA-256) · `UC-30` Hủy job QUEUED & hoàn quota OOM/timeout · `UC-31` Before/After, thêm giỏ & xóa TTL 24h.
- **Phân hệ 4 – Hành Vi, K-Means Insights & Quota (`UC-32..36`):**
  `UC-32` Thu thập lô `user_events` (Consent 1 & chống giả) · `UC-33` Time-Decay `S(p,t)` & Conversion Gap · `UC-34` Phân cụm K-Means & `merchant_ai_insights` · `UC-35` Quota compute/VRAM & `ai_usage_logs` · `UC-36` Báo cáo doanh thu, phễu AI & xuất CSV.

## 3. 20 Màn Hình (`SCR-01..SCR-20`) & 03 User Flow (`UF-01..03`)

- **3 User Flow:**
  - `UF-01` (Khách mua hàng): `SCR-03` (Consent 1) → `SCR-04/05` → `SCR-07` AI Stylist / `SCR-09` AR (Consent 2) → `SCR-10` VTON (Customer + Consent 3 + Quota) → `SCR-06` (JWT Customer gộp giỏ → giữ tồn 15p → VietQR/SePay SSE) → `SCR-08`.
  - `UF-02` (Chủ shop / Staff): `SCR-01` → `SCR-14` (Theme/VietQR/PDF RAG) → `SCR-13` (SP + MediaPipe) → `SCR-15/16/17` (Đơn/Voucher/Kho-Staff) → `SCR-11/12` (KPI + K-Means Insights).
  - `UF-03` (Super Admin): `SCR-18` (Redis/VRAM/lỗi) → `SCR-19` (Tenant/Gói/Tạm khóa) → `SCR-20` (`ai_usage_logs` & `audit_logs`).

| Mã | Route Next.js | Vai trò | Mục đích chính | UC |
| :--- | :--- | :--- | :--- | :--- |
| `SCR-01` | `/register-shop` | Guest | Mở cửa hàng 1-click & chọn preset theme | `UC-05` |
| `SCR-02` | `/login` | Mọi vai trò | Đăng nhập JWT, ĐK khách & tự gộp giỏ phiên | `UC-01..04` |
| `SCR-03` | `/s/[slug]` | Guest, Customer | Trang chủ Storefront theo Theme JSONB + Banner Consent 1 | `UC-16, 32` |
| `SCR-04` | `/s/[slug]/products` | Guest, Customer | Duyệt, lọc & tìm kiếm kép (`bge-m3` / `FashionCLIP`) | `UC-16, 17` |
| `SCR-05` | `/s/[slug]/products/[productSlug]` | Guest, Customer | PDP, biến thể, bảng size S–XXL & Phối cùng còn tồn | `UC-16, 17` |
| `SCR-06` | `/s/[slug]/checkout` | Guest*, Customer | Giỏ hàng, áp 1 Voucher, VietQR động TTL 15p & SSE | `UC-18..21` |
| `SCR-07` | `[Drawer]` trên `/s/[slug]` | Guest*, Customer | AI Stylist Ollama Qwen, Hybrid RAG/RRF & 5 Local Tools | `UC-26, 27` |
| `SCR-08` | `/s/[slug]/orders` | Customer | Theo dõi đơn cá nhân, hủy `PENDING` & đổi size `<= 7d` | `UC-22, 23` |
| `SCR-09` | `/s/[slug]/tryon/ar` | Guest, Customer | AR Overlay Webcam cục bộ (Consent 2, Affine/Homography) | `UC-28` |
| `SCR-10` | `/s/[slug]/tryon/vton` | Customer | FASHN VTON v1.5 (Consent 3, Redis SSE, Before/After) | `UC-29..31` |
| `SCR-11` | `/dashboard` | Tenant Admin | Tổng quan doanh thu, đơn, phễu AI & thanh Quota | `UC-35, 36` |
| `SCR-12` | `/dashboard/insights` | Tenant Admin | K-Means clusters (`k=2..6`), Conversion Gap & đề xuất | `UC-33, 34` |
| `SCR-13` | `/dashboard/products` | Admin, Staff* | SP, SKU, bảng size & kiểm định ảnh Laplacian/Pose | `UC-11..15` |
| `SCR-14` | `/dashboard/settings` | Tenant Admin | Theme JSONB, VietQR/SePay & Tài liệu PDF RAG | `UC-06, 09, 25` |
| `SCR-15` | `/dashboard/orders` | Admin, Staff | Xử lý đơn, đối chiếu `PARTIAL_MISMATCH`, hủy & duyệt đổi size | `UC-22, 23` |
| `SCR-16` | `/dashboard/coupons` | Tenant Admin | Voucher & cờ `is_public_for_ai` | `UC-19` |
| `SCR-17` | `/dashboard/staff` | Admin, Staff* | Kho, nhật ký bất biến, cảnh báo tồn & quyền Staff | `UC-10, 24` |
| `SCR-18` | `/super-admin` | Super Admin | Tổng quan nền tảng, Redis `vton:jobs`, VRAM & tỷ lệ lỗi | `UC-07` |
| `SCR-19` | `/super-admin/tenants` | Super Admin | Quản lý/tạm khóa Tenant, gói `FREE`/`PRO` & quota GPU | `UC-07, 08` |
| `SCR-20` | `/super-admin/ai-logs` | Super Admin | Bảng `ai_usage_logs` duy nhất & `audit_logs` hệ thống | `UC-08, 35` |

## 4. Dữ Liệu Seed Thật (`infra/sql/002_seed_shop_a_b.sql`)

| Hạng mục | Shop A — Urban Basic (`urban-basic`) | Shop B — Street Vibe (`street-vibe`) |
| :--- | :--- | :--- |
| Tenant ID | `aaaaaaaa-0000-0000-0000-000000000001` | `bbbbbbbb-0000-0000-0000-000000000002` |
| Theme / Gói | `#1B365D` / `#0F766E` / `#FFFFFF` (`PRO`) | `#18181B` / `#B91C1C` / `#111827` (`FREE`) |
| Prefix / Bank | `UB-` · `MB` (`DEMO_0900000001`) | `SV-` · `VCB` (`DEMO_0900000002`) |
| SKU chính | `UB-SM-TRANG-M` (389.000đ, tồn 12), `UB-SM-TRANG-L`, `UB-QT-BE-L` (450.000đ, tồn 10), `SHARED-SKU-01` | `SV-HD-DEN-L` (520.000đ, tồn 15), `SV-CG-DEN-M` (490.000đ, tồn 9), `SHARED-SKU-01` |
| Voucher | `LINEN10` (10%, tối đa 50k, đơn `>= 399k`, `is_public_for_ai=true`), `VIPNOIBO` (100k, đơn `>= 700k`, **`is_public_for_ai=false`**) | `DROP50K` (50k, đơn `>= 499k`, `is_public_for_ai=true`) |
| Đơn mẫu | `UB-202612-001` (`payment_ref=UB202612001`, `COMPLETED`, `389.000đ`, khách `customer.a@urban-basic.local`) | *(Chưa có đơn mẫu sẵn)* |
| Tài liệu PDF RAG | `chinh_sach_urban_basic.pdf` (đổi size 7 ngày, miễn ship `>= 500k`, bảo hành nút/đường may 30 ngày) | `chinh_sach_street_vibe.pdf` (đổi size 3 ngày nguyên tag, ship 25k, không hoàn tiền hàng giảm giá) |

## 5. NGUYÊN VĂN 03 Consent UI & Nhãn AI (`BA-DOC-05` Mục 5.2 — KHÔNG TỰ Ý SỬA Ý NGHĨA PHÁP LÝ)

### CONSENT 1 (`v1.0` · `enum = BEHAVIOR_SESSION`)
- **Vị trí:** Banner nhỏ cố định góc dưới Storefront (hiển thị 1 lần đầu phiên; mở lại được ở chân trang "Cài đặt riêng tư"). Không tích sẵn.
- **Tiêu đề:** `"Cho phép ghi nhận thao tác ẩn danh để gợi ý phối đồ tốt hơn?"`
- **Nội dung nguyên văn:**
  > Cửa hàng sử dụng mã phiên ngẫu nhiên (session_id) để ghi nhận các thao tác xem sản phẩm, chọn màu/size, hỏi trợ lý AI, thử đồ và thêm giỏ hàng nhằm cải thiện gợi ý ngay trong cửa hàng này. Chúng tôi KHÔNG theo dõi bạn sang website khác và KHÔNG bán dữ liệu cho bên quảng cáo. Bạn có thể từ chối hoặc rút lại sự đồng ý bất kỳ lúc nào. Dữ liệu hành vi phục vụ thống kê xu hướng tối đa 30 ngày.
- **Nút thao tác:** `[Từ chối]` | `[Đồng ý]`

### CONSENT 2 (`v1.0` · `enum = AR_CAMERA_LOCAL`)
- **Vị trí:** Modal bật lên ngay khi khách nhấn nút "Thử đồ nhanh (AR)", TRƯỚC KHI trình duyệt gọi `getUserMedia()`.
- **Tiêu đề:** `"Bật camera để ướm nhanh áo trực tiếp trên trình duyệt"`
- **Nội dung nguyên văn:**
  > Tính năng AR Overlay sử dụng MediaPipe Pose chạy 100% cục bộ trên thiết bị của bạn để căn chỉnh mẫu áo theo khung vai và hông. Hệ thống KHÔNG ghi hình, KHÔNG tải video thô lên máy chủ hay bên thứ ba. Đèn camera sẽ tự tắt ngay khi bạn đóng màn hình hoặc chuyển trang. Kết quả ướm thử và ước lượng size sơ bộ chỉ mang tính tham khảo.
- **Nút thao tác:** `[Không bật camera]` | `[Đồng ý bật Camera]`

### CONSENT 3 (`v1.0` · `enum = VTON_PHOTO_TEMP`)
- **Vị trí:** Checkbox KHÔNG tích sẵn bên cạnh nút "Tạo ảnh thử đồ AI nét cao" (chỉ hiển thị cho Customer đã đăng nhập).
- **Nội dung tích chọn nguyên văn:**
  > Tôi đồng ý gửi 01 ảnh cá nhân này tới máy chủ AI nội bộ của hệ thống (mô hình mã nguồn mở tự triển khai FASHN VTON v1.5) để tạo ảnh mô phỏng thử đồ. Ảnh không được gửi sang bất kỳ dịch vụ AI thương mại bên ngoài nào, không được dùng để huấn luyện lại mô hình và sẽ tự động xóa sau tối đa 24 giờ. Tôi có thể bấm [Xóa ảnh ngay] sau khi xem xong.
- **Nhãn bắt buộc trên mọi ảnh kết quả VTON (Luật 134/2025/QH15):**
  > Ảnh mô phỏng tạo bởi AI – Chỉ mang tính tham khảo về kiểu dáng và phối màu (không thay thế cam kết form vải thực tế).
- **Nút thao tác:** `[Hủy]` | `[Tôi đồng ý & Tạo ảnh]`
