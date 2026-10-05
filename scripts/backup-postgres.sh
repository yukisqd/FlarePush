#!/usr/bin/env sh
#
# FlarePush — timestamped Postgres backup.
#
# Dumps the compose Postgres container's database to ./backups/. Intended to run
# on the host that owns the prod compose stack:
#
#   ./scripts/backup-postgres.sh
#
# Under the prod profile Postgres publishes no host port, so the dump runs
# *inside* the container and is copied out with `docker compose cp`. Nothing
# needs to be reachable from the host.
#
# Service-account credentials in the dump are already encrypted at rest
# (AES-256-GCM, see crypto.service). That means a dump is useless without the
# matching ENCRYPTION_KEY — back that up separately and NEVER commit it or a
# dump alongside it. Rotating ENCRYPTION_KEY is a separate, documented re-encrypt
# job; this script does not touch keys.

set -eu

BACKUP_DIR="${BACKUP_DIR:-./backups}"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
OUT_FILE="${BACKUP_DIR}/flarepush-${TIMESTAMP}.sql"

# Include the prod overlay so the service name and profile are always correct.
COMPOSE_FILES="${COMPOSE_FILES:--f docker-compose.yml -f docker-compose.prod.yml}"
COMPOSE_PROFILES="${COMPOSE_PROFILES:-prod}"
SERVICE="${POSTGRES_SERVICE:-postgres}"
DB_USER="${POSTGRES_USER:-postgres}"
DB_NAME="${POSTGRES_DB:-flarepush}"

# shellcheck disable=SC2086
compose() {
  # shellcheck disable=SC2086
  docker compose ${COMPOSE_FILES} --profile "${COMPOSE_PROFILES}" "$@"
}

if ! docker compose version >/dev/null 2>&1; then
  echo "❌ docker compose not found. Install the Compose v2 plugin." >&2
  exit 1
fi

if ! compose ps --status running "${SERVICE}" 2>/dev/null | grep -q "${SERVICE}"; then
  echo "❌ Service '${SERVICE}' is not running." >&2
  echo "   Start the stack first, or set POSTGRES_SERVICE to the right service." >&2
  exit 1
fi

mkdir -p "${BACKUP_DIR}"
# Stream straight to a host file via exec -T. --clean makes a repeat of the
# same timestamp overwrite rather than append.
echo "⏳ Dumping '${DB_NAME}' from ${SERVICE}..."
compose exec -T "${SERVICE}" \
  pg_dump --username="${DB_USER}" --dbname="${DB_NAME}" --clean --if-exists --no-owner \
  >"${OUT_FILE}.partial"

# A truncated pg_dump is worse than no backup: refuse to publish it.
if [ ! -s "${OUT_FILE}.partial" ]; then
  echo "❌ Dump produced no output; not keeping an empty backup." >&2
  rm -f "${OUT_FILE}.partial"
  exit 1
fi

mv "${OUT_FILE}.partial" "${OUT_FILE}"
chmod 600 "${OUT_FILE}"

SIZE="$(wc -c <"${OUT_FILE}" | tr -d ' ')"
echo "✅ Backup written: ${OUT_FILE} (${SIZE} bytes)"
echo ""
echo "ℹ️ This dump contains credentials_encrypted values. They stay encrypted"
echo "   without the matching ENCRYPTION_KEY — back that up separately, offline."
echo "   Do not commit backups/ (gitignored)."
echo ""
echo "ℹ️ Restore with:"
echo "   RESTORE_CONFIRM=yes ./scripts/restore-postgres.sh ${OUT_FILE}"
echo ""
echo "ℹ️ Retention: keep a rolling window and test a restore periodically."
echo "   This script never deletes old dumps."
