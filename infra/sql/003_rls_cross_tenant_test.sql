-- =============================================================================
-- BA-DOC-08 v1.0 | 003_rls_cross_tenant_test.sql
-- Kịch bản kiểm chứng cô lập Tenant & ràng buộc vật lý (TC-TEN-01, TC-ORD-01)
-- Chạy bằng: psql "$APP_DATABASE_URL" -v ON_ERROR_STOP=1 -f 003_rls_cross_tenant_test.sql
-- =============================================================================

-- TEST 1: Fail-closed (chưa set app.tenant_id phải trả 0 dòng!)
BEGIN;
SELECT count(*) AS expect_zero_products FROM products;
SELECT count(*) AS expect_zero_coupons  FROM coupons;
COMMIT;

-- TEST 2: Ngữ cảnh Shop A (urban-basic) KHÔNG được thấy DROP50K hoặc SP của Shop B
BEGIN;
SET LOCAL app.tenant_id = 'aaaaaaaa-0000-0000-0000-000000000001';
SELECT slug FROM products ORDER BY slug;          -- Kỳ vọng: chỉ 2 SP Shop A
SELECT code FROM coupons ORDER BY code;           -- Kỳ vọng: LINEN10, VIPNOIBO (0 DROP50K)
SELECT code FROM coupons WHERE code = 'DROP50K';  -- Kỳ vọng: 0 dòng!
COMMIT;

-- TEST 3: Transaction tiếp theo sau COMMIT không bị dính tenant Shop A (pool safe!)
BEGIN;
SELECT count(*) AS expect_zero_after_commit FROM products;
COMMIT;

-- TEST 4: Chặn ghi chéo tenant (WITH CHECK phải báo lỗi RLS)
-- Kỳ vọng ERROR: new row violates row-level security policy for table "coupons"
-- BEGIN;
-- SET LOCAL app.tenant_id = 'aaaaaaaa-0000-0000-0000-000000000001';
-- INSERT INTO coupons (tenant_id, code, discount_type, discount_value)
-- VALUES ('bbbbbbbb-0000-0000-0000-000000000002', 'HACK50', 'PERCENT', 50);
-- COMMIT;

-- TEST 5: Hàm resolve_order_by_payment_ref trả đúng (order_id, tenant_id) cho SePay
SELECT * FROM resolve_order_by_payment_ref('UB202612001');

-- TEST 6: Chặn client gửi event PURCHASE giả (BR-BEH-01)
-- Kỳ vọng ERROR: violates check constraint "chk_event_source_purchase"
-- BEGIN;
-- SET LOCAL app.tenant_id = 'aaaaaaaa-0000-0000-0000-000000000001';
-- INSERT INTO user_events (tenant_id, session_id, event_type, weight_default, source)
-- VALUES ('aaaaaaaa-0000-0000-0000-000000000001', 's1', 'PURCHASE', 10.0, 'client');
-- COMMIT;
