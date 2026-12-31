#!/bin/sh
set -eu

BACKUP_DIR="${BACKUP_DIR:-/backups}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
TIMESTAMP="$(date -u +%Y%m%d_%H%M%S)"

mkdir -p "$BACKUP_DIR"
OUT_FILE="$BACKUP_DIR/sirao_backup_${TIMESTAMP}.sql.gz"

echo "[backup] Dumping PostgreSQL database ${PGDATABASE:-sirao_erp} to $OUT_FILE ..."
pg_dump --no-owner --no-acl | gzip > "$OUT_FILE"

echo "[backup] Pruning backups older than ${RETENTION_DAYS} days ..."
find "$BACKUP_DIR" -type f -name "sirao_backup_*.sql.gz" -mtime +"$RETENTION_DAYS" -delete

echo "[backup] Completed: $OUT_FILE"
