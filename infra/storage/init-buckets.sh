#!/usr/bin/env bash
# Creates the local buckets (TS §2, §14). Safe to run again.
#   private: originals, photos, audio notes. Never publicly readable; access only via pre-signed URLs.
#   media:   encrypted HLS segments and posters. In production only the CDN reads it; locally,
#            anonymous GET stands in for the CDN.
set -euo pipefail

aws_s3() { aws --endpoint-url "$S3_ENDPOINT" "$@"; }

for bucket in "$S3_BUCKET_PRIVATE" "$S3_BUCKET_MEDIA"; do
  if aws_s3 s3api head-bucket --bucket "$bucket" 2>/dev/null; then
    echo "Bucket $bucket exists"
  else
    aws_s3 s3api create-bucket --bucket "$bucket"
    echo "Bucket $bucket created"
  fi
done

# private: no bucket policy, so only signed requests and pre-signed URLs can read it.
if aws_s3 s3api get-bucket-policy --bucket "$S3_BUCKET_PRIVATE" >/dev/null 2>&1; then
  echo "ERROR: bucket $S3_BUCKET_PRIVATE has a bucket policy; remove it (it must never be public)." >&2
  exit 1
fi

# media: anonymous read of objects (no listing), as the CDN would serve them.
aws_s3 s3api put-bucket-policy --bucket "$S3_BUCKET_MEDIA" --policy "{
  \"Version\": \"2012-10-17\",
  \"Statement\": [{
    \"Effect\": \"Allow\",
    \"Principal\": {\"AWS\": [\"*\"]},
    \"Action\": [\"s3:GetObject\"],
    \"Resource\": [\"arn:aws:s3:::$S3_BUCKET_MEDIA/*\"]
  }]
}"

echo "Buckets ready: $S3_BUCKET_PRIVATE (private), $S3_BUCKET_MEDIA (public read)"
