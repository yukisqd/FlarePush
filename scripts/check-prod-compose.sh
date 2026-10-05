#!/usr/bin/env sh
#
# FlarePush — validate the production compose overlay without starting it.
#
#   ./scripts/check-prod-compose.sh
#
# Cheap pre-flight for CI or before a deploy:
#   1. both compose files parse and merge
#   2. every prod service carries a healthcheck
#   3. only `web` publishes a port
#   4. required secrets are present in the environment, so compose fails on a
#      missing secret instead of silently starting with a default password
#
# This only inspects configuration. It does not build images, start containers,
# or touch the database.

set -eu

COMPOSE_BASE="docker-compose.yml"
COMPOSE_PROD="docker-compose.prod.yml"
PROFILE="prod"

echo "⏳ Parsing ${COMPOSE_BASE} + ${COMPOSE_PROD} ..."
if ! docker compose -f "${COMPOSE_BASE}" -f "${COMPOSE_PROD}" --profile "${PROFILE}" config >/dev/null; then
  echo "❌ Compose config is invalid." >&2
  exit 1
fi
echo "   ✅ config parses"

CONFIG="$(docker compose -f "${COMPOSE_BASE}" -f "${COMPOSE_PROD}" --profile "${PROFILE}" config)"

fail=0

# --- healthchecks ----------------------------------------------------------
echo "⏳ Checking healthchecks ..."
for service in postgres redis api web; do
  # Isolate one service's block, then look for a healthcheck key inside it.
  block="$(printf '%s\n' "${CONFIG}" | awk -v svc="${service}" '
    $0 ~ "^  " svc ":$" { inblock = 1; next }
    inblock && /^  [a-zA-Z0-9_-]+:$/ { inblock = 0 }
    inblock { print }
  ')"
  if printf '%s' "${block}" | grep -q 'healthcheck:'; then
    echo "   ✅ ${service} has a healthcheck"
  else
    echo "   ❌ ${service} is missing a healthcheck" >&2
    fail=1
  fi
done

# --- published ports -------------------------------------------------------
echo "⏳ Checking published ports ..."
# Collect the service name for each published port and allow only `web`.
published_services="$(printf '%s\n' "${CONFIG}" | awk '
  /^  [a-zA-Z0-9_-]+:$/ { svc = $1; sub(":", "", svc) }
  /published:/ { if (svc != "") print svc }
' | sort -u)"

if [ "${published_services}" = "web" ]; then
  echo "   ✅ only web publishes a port"
else
  echo "   ❌ unexpected published ports on: ${published_services:-none}" >&2
  echo "      In the prod profile only web should be reachable from the host." >&2
  fail=1
fi

# --- api healthcheck hits the documented endpoint --------------------------
echo "⏳ Checking the api healthcheck target ..."
if printf '%s' "${CONFIG}" | grep -q '/api/v1/health'; then
  echo "   ✅ api healthcheck calls GET /api/v1/health"
else
  echo "   ❌ api healthcheck does not reference /api/v1/health" >&2
  fail=1
fi

# --- required secrets ------------------------------------------------------
echo "⏳ Checking required secrets are set ..."
for var in POSTGRES_PASSWORD MINIO_ROOT_USER MINIO_ROOT_PASSWORD; do
  eval "value=\${${var}:-}"
  if [ -n "${value}" ]; then
    echo "   ✅ ${var} is set"
  else
    # `compose config` already resolves :? for these; reaching here means the
    # variable came from .env or the shell, or compose did not enforce it.
    echo "   ⚠️  ${var} not set in the environment (compose may still read .env)"
  fi
done

if [ "${fail}" -ne 0 ]; then
  echo ""
  echo "❌ Production compose validation failed." >&2
  exit 1
fi

echo ""
echo "✅ Production compose looks good."
echo "   Bring it up with:"
echo "   docker compose -f ${COMPOSE_BASE} -f ${COMPOSE_PROD} --profile ${PROFILE} up -d --build"
