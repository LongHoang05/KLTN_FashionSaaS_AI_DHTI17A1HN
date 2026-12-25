-- =============================================================================
-- BA-DOC-08 v1.0 | 002_seed_shop_a_b.sql
-- Seed dữ liệu mẫu kiểm chứng cô lập Tenant & AI (BA-DOC-05 Bảng 1.1)
--   • Shop A: Urban Basic (urban-basic)  | Prefix: UB- | Voucher: LINEN10 | Đổi size 7d
--   • Shop B: Street Vibe (street-vibe)  | Prefix: SV- | Voucher: DROP50K | Đổi size 3d
-- LƯU Ý: Chạy bằng owner/migration role (KHÔNG phải app_user) để nạp cả 2 Tenant.
--        Mật khẩu mẫu ở đây CHỈ là placeholder hash dev; thay bằng Argon2id thật khi deploy!
-- =============================================================================

BEGIN;

INSERT INTO plans (id, code, name, max_products, max_staff, max_vton_monthly, max_gpu_seconds, max_llm_tokens, price_vnd_month)
VALUES
  ('10000000-0000-0000-0000-000000000001', 'FREE', 'Gói Miễn phí (Khởi đầu)', 50, 2, 20, 1200, 100000, 0),
  ('10000000-0000-0000-0000-000000000002', 'PRO',  'Gói Chuyên nghiệp (Pro)', 500, 10, 200, 12000, 1000000, 299000)
ON CONFLICT (code) DO NOTHING;

INSERT INTO tenants (id, slug, name, status, order_prefix, theme_config, bank_code, bank_account_no, bank_account_name, contact_email)
VALUES
  ('aaaaaaaa-0000-0000-0000-000000000001', 'urban-basic', 'Urban Basic', 'ACTIVE', 'UB-',
   '{"color_primary":"#1B365D","color_accent":"#0F766E","color_surface":"#FFFFFF","font_family":"Inter","home_sections":["hero","new","paired","policy"]}'::jsonb,
   'MB', 'DEMO_0900000001', 'URBAN BASIC STUDIO', 'admin@urban-basic.local'),
  ('bbbbbbbb-0000-0000-0000-000000000002', 'street-vibe', 'Street Vibe', 'ACTIVE', 'SV-',
   '{"color_primary":"#18181B","color_accent":"#B91C1C","color_surface":"#111827","font_family":"Space Grotesk","home_sections":["hero","drop","bestseller"]}'::jsonb,
   'VCB', 'DEMO_0900000002', 'STREET VIBE STORE', 'admin@street-vibe.local')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO users (id, email, password_hash, full_name, phone, is_super_admin)
VALUES
  ('20000000-0000-0000-0000-000000000001', 'superadmin@platform.local',     '$argon2id$dev-placeholder-replace-on-init', 'Quản trị Nền tảng', '0900000000', true),
  ('20000000-0000-0000-0000-000000000002', 'admin@urban-basic.local',       '$argon2id$dev-placeholder-replace-on-init', 'Nguyễn Chủ Shop A', '0900000001', false),
  ('20000000-0000-0000-0000-000000000003', 'staff@urban-basic.local',       '$argon2id$dev-placeholder-replace-on-init', 'Lê Nhân Viên A',    '0900000002', false),
  ('20000000-0000-0000-0000-000000000004', 'customer.a@urban-basic.local',  '$argon2id$dev-placeholder-replace-on-init', 'Trần Khách Hàng A', '0912000001', false),
  ('20000000-0000-0000-0000-000000000005', 'admin@street-vibe.local',       '$argon2id$dev-placeholder-replace-on-init', 'Phạm Chủ Shop B',   '0900000003', false),
  ('20000000-0000-0000-0000-000000000006', 'customer.b@street-vibe.local',  '$argon2id$dev-placeholder-replace-on-init', 'Hoàng Khách Hàng B','0912000002', false)
ON CONFLICT (email) DO NOTHING;

INSERT INTO tenant_members (tenant_id, user_id, role, permissions)
VALUES
  ('aaaaaaaa-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000002', 'TENANT_ADMIN', '{}'::jsonb),
  ('aaaaaaaa-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000003', 'STAFF',        '{"view_stock":true,"update_order":true}'::jsonb),
  ('aaaaaaaa-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000004', 'CUSTOMER',     '{}'::jsonb),
  ('bbbbbbbb-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000005', 'TENANT_ADMIN', '{}'::jsonb),
  ('bbbbbbbb-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000006', 'CUSTOMER',     '{}'::jsonb)
ON CONFLICT (tenant_id, user_id) DO NOTHING;

INSERT INTO subscriptions (id, tenant_id, plan_id, status, period_start, period_end)
VALUES
  ('30000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002', 'SUB_ACTIVE', now(), now() + interval '30 days'),
  ('30000000-0000-0000-0000-000000000002', 'bbbbbbbb-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', 'FREE',       now(), now() + interval '30 days')
ON CONFLICT (id) DO NOTHING;

INSERT INTO categories (id, tenant_id, slug, name, sort_order)
VALUES
  ('40000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'ao-cong-so',    'Áo công sở', 1),
  ('40000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', 'quan-chan-vay', 'Quần & Chân váy', 2),
  ('40000000-0000-0000-0000-000000000003', 'bbbbbbbb-0000-0000-0000-000000000002', 'ao-street',     'Áo Streetwear', 1),
  ('40000000-0000-0000-0000-000000000004', 'bbbbbbbb-0000-0000-0000-000000000002', 'quan-cargo',    'Quần Cargo', 2)
ON CONFLICT (tenant_id, slug) DO NOTHING;

INSERT INTO products (id, tenant_id, category_id, slug, name, description, garment_category, color_family, fit_type, status, attributes, size_chart_json, is_tryon_ready)
VALUES
  ('50000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000001',
   'ao-so-mi-linen-trang', 'Áo sơ mi Linen Trắng Ngà', 'Chất liệu linen pha cotton thoáng mát đi làm mùa hè, form vừa lịch sự.',
   'TOP', 'NEUTRAL', 'REGULAR', 'ACTIVE',
   '{"sub_category":"so_mi","material":["linen","cotton"],"fit_type":"regular","style_tags":["minimalist","smart_casual"],"occasions":["di_lam","di_choi"],"season":["xuan_he","bon_mua"],"color_family":"neutral","color_name":"Trắng ngà","color_hex":"#F5F2EB","en_fashion_caption":"ivory white linen cotton regular fit minimalist button-up shirt"}'::jsonb,
   '{"S":{"h":[155,164],"w":[45,53]},"M":{"h":[162,170],"w":[52,61]},"L":{"h":[168,176],"w":[60,70]},"XL":{"h":[174,182],"w":[69,80]}}'::jsonb, true),
  ('50000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000002',
   'quan-tay-ong-dung-be', 'Quần tây ống đứng màu Be', 'Quần tây ít nhăn mặc đi họp lịch sự, ống đứng tôn dáng.',
   'BOTTOM', 'EARTH', 'REGULAR', 'ACTIVE',
   '{"sub_category":"quan_tay","material":["kaki","polyester"],"fit_type":"regular","style_tags":["minimalist","smart_casual"],"occasions":["di_lam"],"season":["bon_mua"],"color_family":"earth","color_name":"Be","color_hex":"#D6C4A8","en_fashion_caption":"beige tailored wide-leg office trousers"}'::jsonb,
   '{"S":{"h":[155,164],"w":[45,53]},"M":{"h":[162,170],"w":[52,61]},"L":{"h":[168,176],"w":[60,70]}}'::jsonb, true),
  ('50000000-0000-0000-0000-000000000003', 'bbbbbbbb-0000-0000-0000-000000000002', '40000000-0000-0000-0000-000000000003',
   'hoodie-ni-bong-den', 'Hoodie nỉ bông Street Đen', 'Áo hoodie dày ấm mặc mùa đông đi học, form rộng streetwear.',
   'TOP', 'NEUTRAL', 'OVERSIZE', 'ACTIVE',
   '{"sub_category":"hoodie","material":["ni_bong","cotton"],"fit_type":"oversize","style_tags":["streetwear"],"occasions":["di_hoc","di_choi"],"season":["thu_dong"],"color_family":"neutral","color_name":"Đen","color_hex":"#18181B","en_fashion_caption":"oversized boxy black fleece streetwear hoodie"}'::jsonb,
   '{"M":{"h":[162,170],"w":[52,61]},"L":{"h":[168,176],"w":[60,70]},"XL":{"h":[174,182],"w":[69,80]}}'::jsonb, true),
  ('50000000-0000-0000-0000-000000000004', 'bbbbbbbb-0000-0000-0000-000000000002', '40000000-0000-0000-0000-000000000004',
   'quan-cargo-tui-hop-den', 'Quần Cargo túi hộp Đen', 'Quần túi hộp ống rộng màu đen phong cách utility cá tính.',
   'BOTTOM', 'NEUTRAL', 'RELAXED', 'ACTIVE',
   '{"sub_category":"cargo","material":["kaki","cotton"],"fit_type":"relaxed","style_tags":["streetwear"],"occasions":["di_choi"],"season":["bon_mua"],"color_family":"neutral","color_name":"Đen","color_hex":"#1A202C","en_fashion_caption":"black utility cargo pants relaxed fit"}'::jsonb,
   '{"M":{"h":[162,170],"w":[52,61]},"L":{"h":[168,176],"w":[60,70]}}'::jsonb, true)
ON CONFLICT (tenant_id, slug) DO NOTHING;

INSERT INTO product_variants (id, tenant_id, product_id, sku, color_name, color_hex, size, price_vnd, on_hand_qty, reserved_qty)
VALUES
  ('60000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001', 'UB-SM-TRANG-M', 'Trắng ngà', '#F5F2EB', 'M', 389000, 12, 0),
  ('60000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001', 'UB-SM-TRANG-L', 'Trắng ngà', '#F5F2EB', 'L', 389000, 8,  0),
  ('60000000-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000002', 'UB-QT-BE-L',    'Be',        '#D6C4A8', 'L', 450000, 10, 0),
  ('60000000-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000002', 'SHARED-SKU-01', 'Be',        '#D6C4A8', 'M', 450000, 5,  0),
  ('60000000-0000-0000-0000-000000000005', 'bbbbbbbb-0000-0000-0000-000000000002', '50000000-0000-0000-0000-000000000003', 'SV-HD-DEN-L',   'Đen',       '#18181B', 'L', 520000, 15, 0),
  ('60000000-0000-0000-0000-000000000006', 'bbbbbbbb-0000-0000-0000-000000000002', '50000000-0000-0000-0000-000000000004', 'SV-CG-DEN-M',   'Đen',       '#1A202C', 'M', 490000, 9,  0),
  ('60000000-0000-0000-0000-000000000007', 'bbbbbbbb-0000-0000-0000-000000000002', '50000000-0000-0000-0000-000000000004', 'SHARED-SKU-01', 'Đen',       '#1A202C', 'L', 490000, 6,  0)
ON CONFLICT (tenant_id, sku) DO NOTHING;

INSERT INTO product_images (tenant_id, product_id, storage_path, is_primary, is_flatlay, is_tryon_ready, laplacian_score, brightness_yv, pose_ok, file_size_kb)
VALUES
  ('aaaaaaaa-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001', '/tenants/urban-basic/products/ub_sm_01.webp', true, true, true, 164.2, 178.5, true, 142),
  ('aaaaaaaa-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000002', '/tenants/urban-basic/products/ub_qt_01.webp', true, true, true, 142.0, 165.1, true, 138),
  ('bbbbbbbb-0000-0000-0000-000000000002', '50000000-0000-0000-0000-000000000003', '/tenants/street-vibe/products/sv_hd_01.webp', true, true, true, 151.4, 98.2,  true, 164),
  ('bbbbbbbb-0000-0000-0000-000000000002', '50000000-0000-0000-0000-000000000004', '/tenants/street-vibe/products/sv_cg_01.webp', true, true, true, 138.6, 89.0,  true, 155);

INSERT INTO coupons (id, tenant_id, code, description, discount_type, discount_value, max_discount_vnd, min_order_vnd, max_uses, is_public_for_ai)
VALUES
  ('70000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'LINEN10',  'Giảm 10% tối đa 50k cho đơn từ 399k', 'PERCENT',      10,     50000, 399000, 100, true),
  ('70000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', 'VIPNOIBO', 'Mã nội bộ khách VIP (ẩn khỏi AI)',     'FIXED_AMOUNT', 100000, NULL,  700000, 20,  false),
  ('70000000-0000-0000-0000-000000000003', 'bbbbbbbb-0000-0000-0000-000000000002', 'DROP50K',  'Giảm thẳng 50k cho đơn từ 499k',       'FIXED_AMOUNT', 50000,  NULL,  499000, 50,  true)
ON CONFLICT (tenant_id, code) DO NOTHING;

INSERT INTO orders (id, tenant_id, user_id, order_code, payment_ref, status, subtotal_vnd, discount_vnd, total_vnd, shipping_name, shipping_phone, shipping_address, expires_at, paid_at, completed_at)
VALUES
  ('80000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000004',
   'UB-202612-001', 'UB202612001', 'COMPLETED', 389000, 0, 389000,
   'Trần Khách Hàng A', '0912000001', 'Hà Nội (địa chỉ mẫu)', now() - interval '3 days', now() - interval '3 days', now() - interval '2 days')
ON CONFLICT (payment_ref) DO NOTHING;

INSERT INTO order_items (tenant_id, order_id, variant_id, product_name, sku, color_name, size, unit_price_vnd, qty, line_total_vnd)
VALUES
  ('aaaaaaaa-0000-0000-0000-000000000001', '80000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-000000000001',
   'Áo sơ mi Linen Trắng Ngà', 'UB-SM-TRANG-M', 'Trắng ngà', 'M', 389000, 1, 389000);

INSERT INTO knowledge_documents (id, tenant_id, file_name, mime_type, storage_path, page_count, chunk_count, status)
VALUES
  ('90000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'chinh_sach_urban_basic.pdf', 'application/pdf', '/tenants/urban-basic/knowledge/chinh_sach_urban_basic.pdf', 3, 0, 'INDEXING'),
  ('90000000-0000-0000-0000-000000000002', 'bbbbbbbb-0000-0000-0000-000000000002', 'chinh_sach_street_vibe.pdf', 'application/pdf', '/tenants/street-vibe/knowledge/chinh_sach_street_vibe.pdf', 3, 0, 'INDEXING')
ON CONFLICT (id) DO NOTHING;

INSERT INTO consent_logs (tenant_id, user_id, session_id, consent_type, policy_version, action)
VALUES
  ('aaaaaaaa-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000004', 'sess_demo_urban_01',  'BEHAVIOR_SESSION', 'v1.0', 'GRANTED'),
  ('bbbbbbbb-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000006', 'sess_demo_street_01', 'BEHAVIOR_SESSION', 'v1.0', 'GRANTED');

COMMIT;
