#!/usr/bin/env bash
# Nightly database dump for Capistat. Cron (after GEO 02:30 and Hasanoud 02:45, before the S3 copy at 03:15):
#   0 3 * * * /opt/capistat/deploy/backup.sh >> /var/log/capistat-backup.log 2>&1
# /opt/server/offsite-backup.sh copies /opt/capistat/backups to S3.
#
# Restore (into a running stack):
#   gunzip -c backups/capistat-YYYYMMDD-HHMM.sql.gz | docker exec -i capistat-mysql-1 sh -c 'mariadb -uroot -p"$MYSQL_ROOT_PASSWORD"'
set -euo pipefail

DIR=/opt/capistat/backups
KEEP_DAYS=14
FILE="$DIR/capistat-$(date +%Y%m%d-%H%M).sql.gz"

mkdir -p "$DIR"
umask 077

docker exec capistat-mysql-1 sh -c 'mariadb-dump -uroot -p"$MYSQL_ROOT_PASSWORD" --single-transaction --routines --triggers --databases "$MYSQL_DATABASE"' | gzip > "$FILE.part"

# A dump that is empty or not valid gzip must never replace a good backup.
gzip -t "$FILE.part"
[ "$(gunzip -c "$FILE.part" | grep -c 'CREATE TABLE')" -gt 0 ] || { echo "$(date -Is) ERROR: dump has no tables" >&2; rm -f "$FILE.part"; exit 1; }
mv "$FILE.part" "$FILE"

find "$DIR" -name 'capistat-*.sql.gz' -mtime +"$KEEP_DAYS" -delete
echo "$(date -Is) OK: $FILE ($(du -h "$FILE" | cut -f1))"
