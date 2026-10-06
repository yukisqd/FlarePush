#!/usr/bin/env bash
#
# Refuse to run the e2e suite against a non-test API.
#
# WHY
#
# A `dev:api` and the e2e API used to share one Redis database, one BullMQ
# prefix and one queue name, so they shared one queue. A dev API has its worker
# enabled and would drain jobs the e2e suite had just enqueued. Because the e2e
# apps carry deliberately fake service-account keys, the dev worker's
# getAppClient() call hit a credential error and flipped firebase_apps.is_active
# to false mid-test. The failure surfaced as "app is inactive" in the composer,
# pointing nowhere near the real cause.
#
# The queue namespace is now isolated per environment (see
# apps/api/src/config/queue-config.ts), which is the actual fix. This script is a
# second line of defence: it catches the case where isolation is configured but
# something is still wrong, and it fails loudly and early instead of producing a
# confusing test failure 40 seconds in.
#
# It NEVER kills another process. It only reads the health endpoint and exits
# non-zero. Killing is not this script's job: :3001 may be someone's real
# development server, and silently terminating it would be worse than a failed
# test run.
#
# Usage: scripts/guard-e2e-isolation.sh
# Exit:  0 = clear to run, 1 = blocked (message on stderr), 2 = guard error.

set -uo pipefail

# Port a local dev:api is likely to occupy. E2E itself uses 3101.
DEV_API_PORT="${DEV_API_PORT:-3001}"
DEV_API_URL="http://127.0.0.1:${DEV_API_PORT}"
TIMEOUT_SECONDS=3

fail() {
  echo "" >&2
  echo "BLOCKED: $1" >&2
  echo "" >&2
  echo "Stop that process yourself and re-run, or point the guard elsewhere with" >&2
  echo "  DEV_API_PORT=<port> scripts/guard-e2e-isolation.sh" >&2
  exit 1
}

# Nothing listening is the normal, healthy case.
if ! curl -fsS --max-time "$TIMEOUT_SECONDS" "$DEV_API_URL/api/v1/health" >/dev/null 2>&1; then
  # Distinguish "nothing there" from "there but unhealthy / not our API". Either
  # way there is no worker to collide with, so allow.
  exit 0
fi

BODY="$(curl -fsS --max-time "$TIMEOUT_SECONDS" "$DEV_API_URL/api/v1/health" 2>/dev/null || true)"
if [ -z "$BODY" ]; then
  exit 0
fi

# Prefer a JSON parse; fall back to grep so the guard still works without jq.
ENV_VALUE=""
if command -v jq >/dev/null 2>&1; then
  ENV_VALUE="$(printf '%s' "$BODY" | jq -r '.env // empty' 2>/dev/null || true)"
fi
if [ -z "$ENV_VALUE" ]; then
  ENV_VALUE="$(printf '%s' "$BODY" | grep -oE '"env"[[:space:]]*:[[:space:]]*"[^"]*"' | head -1 | sed -E 's/.*"env"[[:space:]]*:[[:space:]]*"([^"]*)".*/\1/')"
fi

case "$ENV_VALUE" in
  test)
    # A test instance on the dev port: it uses the isolated test queue, so a
    # shared port is only cosmetic and not a correctness problem.
    exit 0
    ;;
  dev|production|"")
    fail "an API answering on ${DEV_API_URL} reports env=\"${ENV_VALUE:-unknown}\" (not \"test\").
Its push worker drains the same Redis queue, so it would consume e2e jobs and
deactivate the mock-credential test apps. e2e did not start."
    ;;
  *)
    fail "an API answering on ${DEV_API_URL} reports an unrecognised env=\"${ENV_VALUE}\".
e2e did not start."
    ;;
esac
