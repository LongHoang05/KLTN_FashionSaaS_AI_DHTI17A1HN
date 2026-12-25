-- =============================================================================
-- BA-DOC-08 v1.0 | 001_init_rls_pgvector_checks.sql
-- Áp dụng NGAY SAU `prisma db push` (hoặc ghép vào cuối migration khởi tạo).
-- Mục tiêu: Bật extension, ràng buộc CHECK bất biến, chỉ mục HNSW / GIN,
--           trigger cập nhật tsvector, FORCE ROW LEVEL SECURITY (29 bảng),
--           role app_user (NOBYPASSRLS) và hàm tra cứu SePay SECURITY DEFINER.
-- =============================================================================

BEGIN;

-- 1. EXTENSIONS BẮT BUỘC (PostgreSQL 16+)
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "vector";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";
CREATE EXTENSION IF NOT EXISTS "unaccent";

-- 2. RÀNG BUỘC CHECK BẤT BIẾN (PHÒNG THỦ TẦNG DỮ LIỆU)
ALTER TABLE plans
  DROP CONSTRAINT IF EXISTS chk_plans_nonneg,
  ADD CONSTRAINT chk_plans_nonneg CHECK (
    max_products >= 0 AND max_staff >= 0 AND max_vton_monthly >= 0
    AND max_gpu_seconds >= 0 AND max_llm_tokens >= 0 AND price_vnd_month >= 0
  );

ALTER TABLE subscriptions
  DROP CONSTRAINT IF EXISTS chk_subs_usage_nonneg,
  ADD CONSTRAINT chk_subs_usage_nonneg CHECK (
    vton_used >= 0 AND gpu_seconds_used >= 0 AND llm_tokens_used >= 0
    AND period_end > period_start
  );

-- Chống âm tồn kho & giữ chỗ vượt tồn thực (BR-CAT-01)
ALTER TABLE product_variants
  DROP CONSTRAINT IF EXISTS chk_stock_nonneg,
  ADD CONSTRAINT chk_stock_nonneg CHECK (
    price_vnd >= 0 AND on_hand_qty >= 0 AND reserved_qty >= 0
    AND on_hand_qty >= reserved_qty
  );

ALTER TABLE cart_items
  DROP CONSTRAINT IF EXISTS chk_cart_qty_pos,
  ADD CONSTRAINT chk_cart_qty_pos CHECK (qty > 0);

-- Chống dùng vượt lượt voucher khi đua đồng thời (BR-ORD-03)
ALTER TABLE coupons
  DROP CONSTRAINT IF EXISTS chk_coupon_bounds,
  ADD CONSTRAINT chk_coupon_bounds CHECK (
    discount_value > 0 AND min_order_vnd >= 0 AND used_count >= 0
    AND (max_uses IS NULL OR used_count <= max_uses)
    AND (discount_type <> 'PERCENT' OR discount_value <= 100)
  );

ALTER TABLE orders
  DROP CONSTRAINT IF EXISTS chk_order_amounts,
  ADD CONSTRAINT chk_order_amounts CHECK (
    subtotal_vnd >= 0 AND discount_vnd >= 0 AND total_vnd >= 0
    AND discount_vnd <= subtotal_vnd
  );

ALTER TABLE order_items
  DROP CONSTRAINT IF EXISTS chk_order_item_pos,
  ADD CONSTRAINT chk_order_item_pos CHECK (unit_price_vnd >= 0 AND qty > 0 AND line_total_vnd >= 0);

ALTER TABLE stock_reservations
  DROP CONSTRAINT IF EXISTS chk_res_qty_pos,
  ADD CONSTRAINT chk_res_qty_pos CHECK (qty > 0);

ALTER TABLE inventory_transactions
  DROP CONSTRAINT IF EXISTS chk_inv_ledger,
  ADD CONSTRAINT chk_inv_ledger CHECK (delta_qty <> 0 AND balance_after >= 0);

ALTER TABLE payment_transactions
  DROP CONSTRAINT IF EXISTS chk_pay_amount,
  ADD CONSTRAINT chk_pay_amount CHECK (amount_vnd >= 0);

-- Khóa chặt miền giá trị k = 2..6 cho K-Means (BA-DOC-05)
ALTER TABLE style_clusters
  DROP CONSTRAINT IF EXISTS chk_kmeans_k,
  ADD CONSTRAINT chk_kmeans_k CHECK (k_selected BETWEEN 2 AND 6 AND sample_size >= 0);

-- Chặn mọi event PURCHASE giả từ client ngay tại tầng DB (BR-BEH-01)
ALTER TABLE user_events
  DROP CONSTRAINT IF EXISTS chk_event_source_purchase,
  ADD CONSTRAINT chk_event_source_purchase CHECK (
    source IN ('client', 'server')
    AND (event_type <> 'PURCHASE' OR source = 'server')
  );

ALTER TABLE ai_usage_logs
  DROP CONSTRAINT IF EXISTS chk_ai_usage_nonneg,
  ADD CONSTRAINT chk_ai_usage_nonneg CHECK (
    compute_ms >= 0 AND gpu_seconds >= 0
    AND (tokens_prompt IS NULL OR tokens_prompt >= 0)
    AND (tokens_generated IS NULL OR tokens_generated >= 0)
  );

-- 3. CHỈ MỤC TỪNG PHẦN (PARTIAL UNIQUE / TTL CRON) & CHỈ MỤC HNSW / GIN
CREATE UNIQUE INDEX IF NOT EXISTS uq_cart_tenant_user
  ON carts (tenant_id, user_id) WHERE user_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_stock_res_active_exp
  ON stock_reservations (expires_at) WHERE status = 'RESERVED';

CREATE INDEX IF NOT EXISTS idx_vton_temp_cleanup
  ON vton_jobs (expires_at) WHERE deleted_at IS NULL AND expires_at IS NOT NULL;

-- Chỉ mục HNSW Cosine cho Dual Embedding (512d & 1024d)
CREATE INDEX IF NOT EXISTS idx_prod_emb_clip_hnsw
  ON product_embeddings USING hnsw (clip_embedding vector_cosine_ops)
  WITH (m = 16, ef_construction = 64);

CREATE INDEX IF NOT EXISTS idx_prod_emb_vn_hnsw
  ON product_embeddings USING hnsw (vn_embedding vector_cosine_ops)
  WITH (m = 16, ef_construction = 64);

-- Chỉ mục HNSW Cosine & GIN tsvector cho Hybrid RAG (RRF k=60)
CREATE INDEX IF NOT EXISTS idx_know_chunks_emb_hnsw
  ON knowledge_chunks USING hnsw (embedding vector_cosine_ops)
  WITH (m = 16, ef_construction = 64);

CREATE INDEX IF NOT EXISTS idx_know_chunks_tsv_gin
  ON knowledge_chunks USING gin (tsv);

CREATE INDEX IF NOT EXISTS idx_products_tsv_gin
  ON products USING gin (search_tsv);

-- 4. TRIGGER TỰ ĐỘNG CẬP NHẬT TSVECTOR (TIẾNG VIỆT KHÔNG DẤU + ĐẦY ĐỦ)
CREATE OR REPLACE FUNCTION fn_update_product_tsv() RETURNS trigger AS $$
BEGIN
  NEW.search_tsv :=
    setweight(to_tsvector('simple', unaccent(coalesce(NEW.name, ''))), 'A') ||
    setweight(to_tsvector('simple', unaccent(coalesce(NEW.description, ''))), 'B') ||
    setweight(to_tsvector('simple', unaccent(coalesce(NEW.attributes::text, ''))), 'C');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_products_tsv ON products;
CREATE TRIGGER trg_products_tsv
  BEFORE INSERT OR UPDATE OF name, description, attributes ON products
  FOR EACH ROW EXECUTE FUNCTION fn_update_product_tsv();

CREATE OR REPLACE FUNCTION fn_update_chunk_tsv() RETURNS trigger AS $$
BEGIN
  NEW.tsv := to_tsvector('simple', unaccent(coalesce(NEW.content, '')));
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_chunks_tsv ON knowledge_chunks;
CREATE TRIGGER trg_chunks_tsv
  BEFORE INSERT OR UPDATE OF content ON knowledge_chunks
  FOR EACH ROW EXECUTE FUNCTION fn_update_chunk_tsv();

-- 5. CẤU HÌNH ROW-LEVEL SECURITY (RLS) CHO 28 BẢNG TENANT_ID NOT NULL + AUDIT_LOGS
DO $$
DECLARE
  t text;
  strict_tables text[] := ARRAY[
    'tenant_members', 'subscriptions', 'consent_logs',
    'categories', 'products', 'product_variants', 'product_images',
    'product_embeddings', 'carts', 'cart_items', 'coupons',
    'orders', 'order_items', 'order_status_histories', 'exchange_requests',
    'stock_reservations', 'inventory_transactions', 'payment_transactions',
    'knowledge_documents', 'knowledge_chunks', 'chat_sessions', 'chat_messages',
    'vton_jobs', 'user_events', 'product_interest_scores', 'style_clusters',
    'merchant_ai_insights', 'ai_usage_logs'
  ];
BEGIN
  FOREACH t IN ARRAY strict_tables LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY;', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY;', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_iso_%I ON %I;', t, t);
    EXECUTE format(
      'CREATE POLICY tenant_iso_%I ON %I ' ||
      'USING (tenant_id = NULLIF(current_setting(''app.tenant_id'', true), '''')::uuid) ' ||
      'WITH CHECK (tenant_id = NULLIF(current_setting(''app.tenant_id'', true), '''')::uuid);',
      t, t
    );
  END LOOP;
END $$;

-- Bảng audit_logs: tenant_id có thể NULL (thao tác Super Admin toàn nền tảng)
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_iso_audit_logs ON audit_logs;
CREATE POLICY tenant_iso_audit_logs ON audit_logs
  USING (
    current_setting('app.is_super_admin', true) = 'true'
    OR tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid
  )
  WITH CHECK (
    current_setting('app.is_super_admin', true) = 'true'
    OR tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid
  );

-- 6. HÀM SECURITY DEFINER DUY NHẤT CHO WEBHOOK SEPAY (TRA CỨU TRƯỚC KHI SET LOCAL)
CREATE OR REPLACE FUNCTION resolve_order_by_payment_ref(p_ref text)
RETURNS TABLE(order_id uuid, tenant_id uuid, order_status "OrderStatus", total_vnd int)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT o.id, o.tenant_id, o.status, o.total_vnd
  FROM orders o
  WHERE o.payment_ref = p_ref
  LIMIT 1;
$$;

-- 7. ROLE ỨNG DỤNG KHÔNG BYPASS RLS (DÙNG TRONG DATABASE_URL CỦA NESTJS / FASTAPI)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
    CREATE ROLE app_user LOGIN PASSWORD 'CHANGE_ME_IN_ENV' NOBYPASSRLS NOSUPERUSER NOCREATEDB NOCREATEROLE;
  END IF;
END $$;

GRANT USAGE ON SCHEMA public TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app_user;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO app_user;
REVOKE ALL ON FUNCTION resolve_order_by_payment_ref(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION resolve_order_by_payment_ref(text) TO app_user;

-- Bảo vệ tính bất biến append-only cho sổ cái kho & lịch sử đơn
REVOKE UPDATE, DELETE ON inventory_transactions, order_status_histories, audit_logs FROM app_user;

COMMIT;
