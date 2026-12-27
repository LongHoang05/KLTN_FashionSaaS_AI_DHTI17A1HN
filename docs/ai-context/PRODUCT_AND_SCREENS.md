# Sản Phẩm, 5 Vai Trò RBAC, 36 UC, 20 SCR, Đa Ngành Hàng & 3 Consent AI

Tổng hợp ngắn gọn từ `BA-DOC-03 v1.0`, `BA-DOC-05 v1.0`, `BA-DOC-06 v1.0` và định hướng giao diện thống nhất + đa ngành hàng thời trang.

## 1. 05 Vai Trò RBAC (và 02 Tác Nhân Hệ Thống)

| Vai trò | Phạm vi quyền cốt lõi | Giới hạn chính |
| :--- | :--- | :--- |
| **Guest** | Xem/lọc SP đa ngành hàng, tìm kiếm kép, hỏi AI Stylist công khai, thử AR Overlay (cho quần áo), đăng ký tài khoản hoặc mở shop mới (`UC-01, 05, 16..18, 26, 28, 32`) | Rate-limit AI Stylist (15 câu/giờ); phải đăng nhập để đặt hàng, tra đơn hoặc gọi VTON |
| **Customer** | Kế thừa Guest + giỏ hàng DB, áp voucher, đặt hàng VietQR, tra đơn cá nhân, đổi size `<= 7d`, đầy đủ AI Stylist & FASHN VTON v1.5 | Chỉ thao tác dữ liệu cá nhân trong đúng 1 Tenant (chặn IDOR) |
| **Staff** | Xem sản phẩm/tồn kho, cập nhật tiến trình đơn, hỗ trợ hủy/đổi size, tiếp nhận chat chuyển tiếp theo quyền JSONB | Không sửa cấu hình shop, gói thuê bao hay phân quyền quản trị |
| **Tenant Admin** | Toàn quyền trong 1 shop: tùy chỉnh `theme_config` JSONB tại `SCR-14`, VietQR/SePay, Staff, danh mục, SP/SKU/size/MediaPipe, voucher, kho, đơn, PDF RAG, `merchant_ai_insights` | Cô lập cứng theo `tenant_id` qua PG16 `FORCE RLS` |
| **Super Admin** | Quản lý/tạm khóa Tenant, gói `FREE`/`PRO`, hạn mức compute/VRAM, giám sát Redis `vton:jobs` & `ai_usage_logs` | Không đọc chi tiết đơn/khách riêng của shop nếu không có `audit_logs` |
| *SePay / Cron* | **VietQR/SePay** (`<<external>>` duy nhất): gửi webhook thanh toán. **Cron/Redis Worker**: nhả kho TTL 15p (60s), xóa ảnh VTON TTL 24h (1h), chạy K-Means & `vton:jobs`. | SePay bắt buộc HMAC/Apikey + idempotent `sepay_tx_id` |

## 2. Giao Diện Thống Nhất, Đa Ngành Hàng & Quy Tắc `supports_tryon`

### 2.1. Base Theme mặc định & Tùy biến theo Tenant
- Toàn bộ Storefront dùng **DUY NHẤT 01 base theme mặc định trung tính, tối giản** (minimalist editorial: nền `#FFFFFF`, bề mặt `#F8FAFC`, chữ & màu chủ đạo `#18181B`, màu nhấn `#0F766E` chỉ dùng tiết chế cho badge AI/AR). Không chia cứng 2 theme khác nhau trong mã nguồn giao diện.
- Vẫn giữ nguyên cơ chế **`tenants.theme_config` JSONB** ánh xạ sang semantic CSS tokens (`--color-primary`, `--color-accent`, `--color-surface`) trong `apps/web/src/app/globals.css`, giúp **Tenant Admin** vào `SCR-14 (/dashboard/settings)` tự đổi màu chủ đạo, màu nhấn, logo, banner và chế độ sáng/tối mà không cần sửa code.

### 2.2. 05 Nhóm Danh Mục Thời Trang & Tỷ Trọng Dữ Liệu Mẫu
- **5 nhóm danh mục hiển thị:** **Áo**, **Quần & Váy**, **Giày dép**, **Túi xách**, **Trang sức & Đồng hồ** (vòng tay, dây chuyền, đồng hồ).
- **Tỷ trọng dữ liệu mẫu:**
  - **70–80% Quần áo** (*Áo*, *Quần & Váy*): lõi chính cho tìm kiếm kép, kiểm định ảnh MediaPipe và thử đồ ảo.
  - **20–30% Phụ kiện & Giày túi** (*Giày dép*, *Túi xách*, *Đồng hồ*, *Vòng tay*, *Dây chuyền*): giúp Storefront đa dạng và AI Stylist gợi ý trọn bộ phối hoàn chỉnh.

### 2.3. Quy Tắc Cờ `supports_tryon` (Giới Hạn Có Chủ Đích Của `FASHN VTON v1.5`)
| Nhóm sản phẩm | Cờ `supports_tryon` | Tìm kiếm kép (`FashionCLIP`) & AI Stylist phối đồ | Thử đồ AR & AI Try-On (`FASHN VTON v1.5`) |
| :--- | :--- | :--- | :--- |
| **Quần áo** (Áo, Quần & Váy) | `true` | Hỗ trợ đầy đủ | **Hiển thị bình thường** (badge `AR` cho nhóm áo đạt chuẩn, nút Thử đồ AR / Thử đồ AI trên PDP) |
| **Giày dép, Túi xách, Đồng hồ, Vòng tay, Dây chuyền** | `false` | Hỗ trợ đầy đủ (bán, lọc, tìm kiếm ảnh/chữ, gợi ý phối đồ đi kèm) | **ẨN hoàn toàn** nút/badge thử đồ ảo — giới hạn có chủ đích do `FASHN VTON v1.5` chuyên xử lý trang phục thân trên/dưới |

## 3. Danh Mục 36 Use Case (`UC-01..UC-36`)

- **Phân hệ 1 – SaaS, Multi-tenancy & RBAC (`UC-01..11`):**
  `UC-01` Đăng ký khách · `UC-02` Đăng nhập JWT & RBAC · `UC-03` Refresh & Đăng xuất · `UC-04` Hồ sơ cá nhân · `UC-05` Mở shop & khởi tạo Tenant tự động · `UC-06` Custom Domain (Could) · `UC-07` Giám sát Tenant/GPU/Redis · `UC-08` Quản lý gói/quota/tạm khóa Tenant · `UC-09` Cấu hình shop/Theme/VietQR · `UC-10` Quản lý & phân quyền Staff · `UC-11` Danh mục 2 cấp.
- **Phân hệ 2 – Catalog, MediaPipe, Storefront, Đơn & VietQR (`UC-12..24`):**
  `UC-12` Sản phẩm cha & trạng thái · `UC-13` Biến thể SKU & bảng size · `UC-14` Ảnh try-on & Dual Embedding (512d/1024d) · `UC-15` Kiểm định ảnh OpenCV (Laplacian, Y/V) & MediaPipe · `UC-16` Duyệt Storefront/lọc/PDP · `UC-17` Tìm kiếm kép & gợi ý phối đồ · `UC-18` Giỏ hàng & gộp giỏ · `UC-19` Voucher & cờ AI công khai · `UC-20` Đặt hàng, áp voucher & giữ tồn TTL 15p · `UC-21` VietQR động & Webhook SePay idempotent · `UC-22` Tiến trình đơn & theo dõi đơn · `UC-23` Hủy đơn, hoàn kho & đổi size (`<= 7d`) · `UC-24` Nhập/kiểm kê kho & cảnh báo tồn thấp.
- **Phân hệ 3 – AI Stylist & Hybrid Try-On (`UC-25..31`):**
  `UC-25` Quản lý PDF/MD tri thức RAG · `UC-26` AI Stylist (Ollama + Hybrid RAG/RRF) · `UC-27` 5 Local Tool Calling · `UC-28` AR Overlay Webcam cục bộ (Affine/Homography) · `UC-29` FASHN VTON v1.5 (Redis + SHA-256) · `UC-30` Hủy job QUEUED & hoàn quota OOM/timeout · `UC-31` Before/After, thêm giỏ & xóa TTL 24h.
- **Phân hệ 4 – Hành Vi, K-Means Insights & Quota (`UC-32..36`):**
  `UC-32` Thu thập lô `user_events` (Consent 1 & chống giả) · `UC-33` Time-Decay `S(p,t)` & Conversion Gap · `UC-34` Phân cụm K-Means & `merchant_ai_insights` · `UC-35` Quota compute/VRAM & `ai_usage_logs` · `UC-36` Báo cáo doanh thu, phễu AI & xuất CSV.

## 4. 20 Màn Hình (`SCR-01..SCR-20`) & 03 User Flow (`UF-01..03`)

- **3 User Flow:**
  - `UF-01` (Khách mua hàng): `SCR-03` (Consent 1) → `SCR-04/05` → `SCR-07` AI Stylist / `SCR-09` AR (Consent 2, chỉ `supports_tryon=true`) → `SCR-10` VTON (Customer + Consent 3 + Quota, chỉ `supports_tryon=true`) → `SCR-06` (JWT Customer gộp giỏ → giữ tồn 15p → VietQR/SePay SSE) → `SCR-08`.
  - `UF-02` (Chủ shop / Staff): `SCR-01` → `SCR-14` (Theme JSONB/VietQR/PDF RAG) → `SCR-13` (SP đa ngành hàng + MediaPipe) → `SCR-15/16/17` (Đơn/Voucher/Kho-Staff) → `SCR-11/12` (KPI + K-Means Insights).
  - `UF-03` (Super Admin): `SCR-18` (Redis/VRAM/lỗi) → `SCR-19` (Tenant/Gói/Tạm khóa) → `SCR-20` (`ai_usage_logs` & `audit_logs`).

| Mã | Route Next.js | Vai trò | Mục đích chính | UC |
| :--- | :--- | :--- | :--- | :--- |
| `SCR-01` | `/register-shop` | Guest | Mở cửa hàng 1-click trên base theme mặc định | `UC-05` |
| `SCR-02` | `/login` | Mọi vai trò | Đăng nhập JWT, ĐK khách & tự gộp giỏ phiên | `UC-01..04` |
| `SCR-03` | `/s/[slug]` | Guest, Customer | Trang chủ Storefront đa ngành hàng (kế thừa `theme_config`) + Consent 1 | `UC-16, 32` |
| `SCR-04` | `/s/[slug]/products` | Guest, Customer | Duyệt 5 danh mục, lọc & tìm kiếm kép (`Vietnamese_Embedding` / `FashionCLIP`) | `UC-16, 17` |
| `SCR-05` | `/s/[slug]/products/[productSlug]` | Guest, Customer | PDP, biến thể, ẩn/hiện Try-On theo `supports_tryon` & Phối cùng còn tồn | `UC-16, 17` |
| `SCR-06` | `/s/[slug]/checkout` | Guest*, Customer | Giỏ hàng, áp 1 Voucher, VietQR động TTL 15p & SSE | `UC-18..21` |
| `SCR-07` | `[Drawer]` trên `/s/[slug]` | Guest*, Customer | AI Stylist Ollama Qwen, Hybrid RAG/RRF & 5 Local Tools (phối cả phụ kiện) | `UC-26, 27` |
| `SCR-08` | `/s/[slug]/orders` | Customer | Theo dõi đơn cá nhân, hủy `PENDING` & đổi size `<= 7d` | `UC-22, 23` |
| `SCR-09` | `/s/[slug]/tryon/ar` | Guest, Customer | AR Overlay Webcam cục bộ (Consent 2, chỉ quần áo `supports_tryon=true`) | `UC-28` |
| `SCR-10` | `/s/[slug]/tryon/vton` | Customer | FASHN VTON v1.5 (Consent 3, Redis SSE, Before/After, chỉ quần áo) | `UC-29..31` |
| `SCR-11` | `/dashboard` | Tenant Admin | Tổng quan doanh thu, đơn, phễu AI & thanh Quota | `UC-35, 36` |
| `SCR-12` | `/dashboard/insights` | Tenant Admin | K-Means clusters (`k=2..6`), Conversion Gap & đề xuất | `UC-33, 34` |
| `SCR-13` | `/dashboard/products` | Admin, Staff* | SP đa ngành hàng, SKU, cờ `supports_tryon` & kiểm định ảnh Laplacian/Pose | `UC-11..15` |
| `SCR-14` | `/dashboard/settings` | Tenant Admin | Tùy chỉnh `theme_config` JSONB (màu, logo, banner, sáng/tối), VietQR & PDF RAG | `UC-06, 09, 25` |
| `SCR-15` | `/dashboard/orders` | Admin, Staff | Xử lý đơn, đối chiếu `PARTIAL_MISMATCH`, hủy & duyệt đổi size | `UC-22, 23` |
| `SCR-16` | `/dashboard/coupons` | Tenant Admin | Voucher & cờ `is_public_for_ai` | `UC-19` |
| `SCR-17` | `/dashboard/staff` | Admin, Staff* | Kho, nhật ký bất biến, cảnh báo tồn & quyền Staff | `UC-10, 24` |
| `SCR-18` | `/super-admin` | Super Admin | Tổng quan nền tảng, Redis `vton:jobs`, VRAM & tỷ lệ lỗi | `UC-07` |
| `SCR-19` | `/super-admin/tenants` | Super Admin | Quản lý/tạm khóa Tenant, gói `FREE`/`PRO` & quota GPU | `UC-07, 08` |
| `SCR-20` | `/super-admin/ai-logs` | Super Admin | Bảng `ai_usage_logs` duy nhất & `audit_logs` hệ thống | `UC-08, 35` |

## 5. Dữ Liệu Seed Multi-Tenant Hiện Hữu (`infra/sql/002_seed_shop_a_b.sql`)

Hai tenant mẫu trong SQL seed phục vụ kiểm thử cách ly dữ liệu `FORCE RLS` (cùng dùng chung 1 base theme mặc định trên Storefront trừ khi Tenant Admin tùy chỉnh tại `SCR-14`):
- **Tenant A (`urban-basic`, `aaaaaaaa-0000-0000-0000-000000000001`, gói `PRO`, prefix `UB-`):** SKU quần áo `UB-SM-TRANG-M` (`389.000đ`), `UB-QT-BE-L` (`450.000đ`), `SHARED-SKU-01`; voucher `LINEN10` (`is_public_for_ai=true`), `VIPNOIBO` (`is_public_for_ai=false`); đơn mẫu `UB-202612-001`; PDF `chinh_sach_urban_basic.pdf`.
- **Tenant B (`street-vibe`, `bbbbbbbb-0000-0000-0000-000000000002`, gói `FREE`, prefix `SV-`):** SKU `SV-HD-DEN-L` (`520.000đ`), `SV-CG-DEN-M` (`490.000đ`), `SHARED-SKU-01`; voucher `DROP50K` (`is_public_for_ai=true`); PDF `chinh_sach_street_vibe.pdf`.

## 6. NGUYÊN VĂN 03 Consent UI & Nhãn AI (`BA-DOC-05` Mục 5.2 — KHÔNG TỰ Ý SỬA Ý NGHĨA PHÁP LÝ)

### CONSENT 1 (`v1.0` · `enum = BEHAVIOR_SESSION`)
- **Vị trí:** Banner nhỏ cố định góc dưới Storefront (hiển thị 1 lần đầu phiên; mở lại được ở chân trang "Cài đặt riêng tư"). Không tích sẵn.
- **Tiêu đề:** `"Cho phép ghi nhận thao tác ẩn danh để gợi ý phối đồ tốt hơn?"`
- **Nội dung nguyên văn:**
  > Cửa hàng sử dụng mã phiên ngẫu nhiên (session_id) để ghi nhận các thao tác xem sản phẩm, chọn màu/size, hỏi trợ lý AI, thử đồ và thêm giỏ hàng nhằm cải thiện gợi ý ngay trong cửa hàng này. Chúng tôi KHÔNG theo dõi bạn sang website khác và KHÔNG bán dữ liệu cho bên quảng cáo. Bạn có thể từ chối hoặc rút lại sự đồng ý bất kỳ lúc nào. Dữ liệu hành vi phục vụ thống kê xu hướng tối đa 30 ngày.
- **Nút thao tác:** `[Từ chối]` | `[Đồng ý]`

### CONSENT 2 (`v1.0` · `enum = AR_CAMERA_LOCAL`)
- **Vị trí:** Modal bật lên ngay khi khách nhấn nút "Thử đồ nhanh (AR)" (chỉ hiển thị với sản phẩm `supports_tryon = true`), TRƯỚC KHI trình duyệt gọi `getUserMedia()`.
- **Tiêu đề:** `"Bật camera để ướm nhanh áo trực tiếp trên trình duyệt"`
- **Nội dung nguyên văn:**
  > Tính năng AR Overlay sử dụng MediaPipe Pose chạy 100% cục bộ trên thiết bị của bạn để căn chỉnh mẫu áo theo khung vai và hông. Hệ thống KHÔNG ghi hình, KHÔNG tải video thô lên máy chủ hay bên thứ ba. Đèn camera sẽ tự tắt ngay khi bạn đóng màn hình hoặc chuyển trang. Kết quả ướm thử và ước lượng size sơ bộ chỉ mang tính tham khảo.
- **Nút thao tác:** `[Không bật camera]` | `[Đồng ý bật Camera]`

### CONSENT 3 (`v1.0` · `enum = VTON_PHOTO_TEMP`)
- **Vị trí:** Checkbox KHÔNG tích sẵn bên cạnh nút "Tạo ảnh thử đồ AI nét cao" (chỉ hiển thị cho Customer đã đăng nhập và sản phẩm `supports_tryon = true`).
- **Nội dung tích chọn nguyên văn:**
  > Tôi đồng ý gửi 01 ảnh cá nhân này tới máy chủ AI nội bộ của hệ thống (mô hình mã nguồn mở tự triển khai FASHN VTON v1.5) để tạo ảnh mô phỏng thử đồ. Ảnh không được gửi sang bất kỳ dịch vụ AI thương mại bên ngoài nào, không được dùng để huấn luyện lại mô hình và sẽ tự động xóa sau tối đa 24 giờ. Tôi có thể bấm [Xóa ảnh ngay] sau khi xem xong.
- **Nhãn bắt buộc trên mọi ảnh kết quả VTON (Luật 134/2025/QH15):**
  > Ảnh mô phỏng tạo bởi AI – Chỉ mang tính tham khảo về kiểu dáng và phối màu (không thay thế cam kết form vải thực tế).
- **Nút thao tác:** `[Hủy]` | `[Tôi đồng ý & Tạo ảnh]`
