#!/bin/sh
set -eu

: "${DATABASE_URL:?}" "${BUCKET:?}" "${ENDPOINT:?}" "${REGION:?}" "${ACCESS_KEY_ID:?}" "${SECRET_ACCESS_KEY:?}"

export RCLONE_CONFIG_STORE_TYPE=s3
export RCLONE_CONFIG_STORE_PROVIDER=Other
export RCLONE_CONFIG_STORE_ENDPOINT="$ENDPOINT"
export RCLONE_CONFIG_STORE_REGION="$REGION"
export RCLONE_CONFIG_STORE_ACCESS_KEY_ID="$ACCESS_KEY_ID"
export RCLONE_CONFIG_STORE_SECRET_ACCESS_KEY="$SECRET_ACCESS_KEY"
export RCLONE_S3_NO_CHECK_BUCKET=true
export RCLONE_CONFIG=/dev/null

name="coin_binder-$(date -u +%Y-%m-%dT%H-%M-%SZ).dump"
file="/tmp/$name"

pg_dump --format=custom --no-owner --no-privileges --file="$file" "$DATABASE_URL"
pg_restore --list "$file" > /dev/null

rclone copyto "$file" "store:$BUCKET/daily/$name"
rclone delete "store:$BUCKET/daily" --include "coin_binder-*.dump" --min-age "${RETENTION_DAYS:-30}d"

echo "backup $name saved ($(wc -c < "$file") bytes)"
