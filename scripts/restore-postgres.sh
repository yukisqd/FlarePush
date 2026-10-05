#!/usr/bin/env sh
#
# FlarePush — DESTRUCTIVE Postgres restore.
#
# Overwrites the target database with the contents of a backup file. This
# DROPS and recreates the public schema, so every notification, delivery, app,
# device and template in it is destroyed and replaced.
#
#   RESTORE_CONFIRM=yes ./scripts/restore-postgres.sh backups/flarepush-<ts>.sql
#
# RESTORE_CONFIRM=yes is mandatory. Without it the script refuses to run and
# changes nothing. This guard exists because there is no undo and no
# confirmation prompt that survives a copy-pasted command in CI.
#
# Credentials in a restored dump are AES-256-GCM ciphertext. They decrypt only
# with the ENCRYPTION_KEY that was in use when the dump was taken. Restoring a
# dump into a stack configured with a DIFFERENT key leaves every stored app
# undecryptable — the apps will fail to send until re-entered. This script does
# not rotate keys.

set -eu

BACKUP_DIR="${BACKUP_DIR:-./backups}"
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

usage() {
  echo "Usage: RESTORE_CONFIRM=yes $0 <backup.sql>" >&2
  echo "" >&2
  echo "This is destructive: it drops and recreates the '${DB_NAME}' schema." >&2
}

if [ "${RESTORE_CONFIRM:-}" != "yes" ]; then
  echo "❌ Refusing to restore without RESTORE_CONFIRM=yes" >&2
  echo "" >&2
  usage
  exit 1
fi

BACKUP_FILE="${1:-}"
if [ -z "${BACKUP_FILE}" ]; then
  echo "❌ No backup file given." >&2
  usage
  exit 1
fi

if [ ! -f "${BACKUP_FILE}" ]; then
  echo "❌ Backup file not found: ${BACKUP_FILE}" >&2
  echo "   Available backups:" >&2
  ls -1 "${BACKUP_DIR}" 2>/dev/null | sed 's/^/     /' >&2 || echo "     (none)" >&2
  exit 1
fi

if [ ! -s "${BACKUP_FILE}" ]; then
  echo "❌ Backup file is empty: ${BACKUP_FILE}" >&2
  exit 1
fi

# Cheap sanity check: a real pg_dump always starts with a comment/SET preamble
# and contains CREATE TABLE. Refuse obvious junk before touching the database.
if ! head -n 200 "${BACKUP_FILE}" | grep -qE 'PostgreSQL database dump|CREATE TABLE|SET '; then
  echo "❌ ${BACKUP_FILE} does not look like a pg_dump file; refusing." >&2
  exit 1
fi

if ! compose ps --status running "${SERVICE}" 2>/dev/null | grep -q "${SERVICE}"; then
  echo "❌ Service '${SERVICE}' is not running." >&2
  exit 1
fi

cat <<EOF
⚠️  DESTRUCTIVE RESTORE
    database : ${DB_NAME}
    service  : ${SERVICE}
    from     : ${BACKUP_FILE}
    ($(wc -c <"${BACKUP_FILE}" | tr -d ' ') bytes)

    Everything currently in ${DB_NAME} will be dropped and replaced.
    ENCRYPTION_KEY is NOT changed: if it differs from the key used when this
    dump was taken, stored app credentials will not decrypt.

EOF

printf "Type the database name to continue: "
read -r CONFIRM_DB
if [ "${CONFIRM_DB}" != "${DB_NAME}" ]; then
  echo "❌ Confirmation did not match '${DB_NAME}'. Nothing was changed."
  exit 1
fi

echo "⏳ Terminating other connections to ${DB_NAME}..."
# Stop the api so it is not holding connections (and not writing) mid-restore.
API_RUNNING=0
if compose ps --status running api 2>/dev/null | grep -q api; then
  echo "   stopping api container during restore"
  compose stop api >/dev/null
  API_RUNNING=1
fi

# shellcheck disable=SC2086
compose exec -T "${SERVICE}" \
  psql --username="${DB_USER}" --dbname="${DB_NAME}" \
  -v ON_ERROR_STOP=1 \
  -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${DB_NAME}' AND pid <> pg_backend_pid();" \
  >/dev/null

echo "⏳ Applying ${BACKUP_FILE}..."
if compose exec -T "${SERVICE}" \
  psql --username="${DB_USER}" --dbname="${DB_NAME}" -v ON_ERROR_STOP=1 -q \
  <"${BACKUP_FILE}"; then
  echo "✅ Restore complete."
else
  echo "" >&2
  echo "❌ Restore FAILED. The database is in a partial state." >&2
  echo "   Do not start the api until you have re-run a known-good dump." >&2
  exit 1
fi

if [ "${API_RUNNING}" -eq 1 ]; then
  echo "⏳ Starting api..."
  compose start api >/dev/null
fi

echo ""
echo "ℹ️ Verify before trusting the data:"
echo "   docker compose -f docker-compose.yml -f docker-compose.prod.yml --profile prod \\"
echo "     exec postgres psql -U ${DB_USER} -d ${DB_NAME} -c 'SELECT status, count(*) FROM notifications GROUP BY status;'"
echo ""
echo "ℹ️ Health check: curl -s http://localhost:3001/api/v1/health"
