#!/usr/bin/env bash
# =============================================================================
# Khởi tạo 3 bucket S3 trên RustFS bằng AWS CLI (thay thế minio/mc đã lưu trữ)
# Chạy sau khi container fashion_rustfs đã sẵn sàng trên 127.0.0.1:9000.
# =============================================================================
set -euo pipefail
source .env

export AWS_ACCESS_KEY_ID="${S3_ACCESS_KEY}"
export AWS_SECRET_ACCESS_KEY="${S3_SECRET_KEY}"
export AWS_DEFAULT_REGION="${S3_REGION:-us-east-1}"

for BUCKET in "${S3_BUCKET_CATALOG}" "${S3_BUCKET_KNOWLEDGE}" "${S3_BUCKET_VTON_TEMP}"; do
  echo "Creating bucket: ${BUCKET}..."
  aws --endpoint-url "http://127.0.0.1:9000" s3 mb "s3://${BUCKET}" || true
done

echo "Done! Verify TTL 24h cleanup job is scheduled for ${S3_BUCKET_VTON_TEMP}."
