#!/usr/bin/env bash
# =============================================================================
# DOC-10 v1.0 | curl_smoke_tests.sh
# Chạy kiểm tra nhanh sau khi khởi động Docker Compose (DOC-09) & DB (DOC-08)
# =============================================================================
set -euo pipefail
API="http://localhost/api/v1"
source .env 2>/dev/null || true

echo "=== 1. Health Check ==="
curl -sf "${API}/health" | head -c 300 && echo ""

echo "=== 2. SePay Webhook: sai API Key phải trả HTTP 401 ==="
STATUS=$(curl -s -o /dev/null -w "%{http_code}" -X POST "${API}/webhooks/sepay" \
  -H "Content-Type: application/json" \
  -H "Authorization: Apikey WRONG_KEY" \
  -d @sepay-webhook.sample.json)
echo "Expect 401 -> Got: ${STATUS}"

echo "=== 3. SePay Webhook: đúng API Key phải trả HTTP 200 {\"success\":true} ==="
curl -s -w "\nHTTP %{http_code}\n" -X POST "${API}/webhooks/sepay" \
  -H "Content-Type: application/json" \
  -H "Authorization: Apikey ${SEPAY_WEBHOOK_API_KEY:-CHANGE_ME_SEPAY_KEY}" \
  -d @sepay-webhook.sample.json

echo "=== 4. Test SSE AI Stylist không bị Caddy đệm chunk (curl -N) ==="
curl -N -s -X POST "${API}/stylist/chat" \
  -H "Content-Type: application/json" \
  -H "X-Tenant-Slug: urban-basic" \
  -H "X-Session-Id: sess_smoke_01" \
  -d '{"anonSessionId":"sess_smoke_01","message":"Đơn 420k có mã giảm nào?"}' | head -n 20
