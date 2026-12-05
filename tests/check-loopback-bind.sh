#!/usr/bin/env bash
# Fails if the app port bind is 0.0.0.0 (or left unbound, which
# Docker publishes on 0.0.0.0). The local-run compose file must pin 127.0.0.1.
#
# The compose/E2E job moved out of .github/workflows/ci.yml (transit-only,
# issue #167), so the generated compose file now lives in scripts/local-ci.sh.
# This check follows it there; ci.yml is kept as a negative guard only.
set -euo pipefail

ROOT=$(cd "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)
CI="$ROOT/.github/workflows/ci.yml"
LOCAL_RUN="$ROOT/scripts/local-ci.sh"
COMPOSE="$ROOT/docker-compose.yml"

fail() { printf 'FAIL: %s\n' "$1" >&2; exit 1; }
[ -f "$LOCAL_RUN" ] || fail "missing $LOCAL_RUN"

# The generated local-ci compose file must pin the app port to loopback.
# Literal ${COMPOSE_APP_PORT} in the script, not a shell expansion.
# shellcheck disable=SC2016
grep -F '127.0.0.1:${COMPOSE_APP_PORT}:3000' "$LOCAL_RUN" >/dev/null \
  || fail "local-ci.sh compose file must publish 127.0.0.1:\${COMPOSE_APP_PORT}:3000"

# An unbound "${COMPOSE_APP_PORT}:3000" mapping defaults to 0.0.0.0.
if grep -E '"\$\{COMPOSE_APP_PORT\}:3000"' "$LOCAL_RUN" >/dev/null; then
  fail "local-ci.sh still has an unbound \${COMPOSE_APP_PORT}:3000 mapping (Docker would bind 0.0.0.0)"
fi

# The local-ci compose generator must never publish a 0.0.0.0 bind.
if grep -E '0\.0\.0\.0(:[0-9$]|[$\{])' "$LOCAL_RUN" >/dev/null; then
  fail "local-ci.sh compose file publishes a 0.0.0.0 bind"
fi

# shellcheck disable=SC2016
if grep -F '0.0.0.0:${COMPOSE_APP_PORT}:3000' "$LOCAL_RUN" >/dev/null; then
  fail "local-ci.sh publishes the app port on 0.0.0.0"
fi

# ci.yml regression guard (negative only): if a port mapping ever returns to
# ci.yml, it must be loopback — never 0.0.0.0, never unbound.
if [ -f "$CI" ]; then
  # shellcheck disable=SC2016
  if grep -F '0.0.0.0:${APP_PORT_VALUE}:3000' "$CI" >/dev/null; then
    fail "ci.yml publishes the app port on 0.0.0.0"
  fi
  if grep -E '"\$\{APP_PORT_VALUE\}:3000"' "$CI" >/dev/null; then
    fail "ci.yml still has an unbound \${APP_PORT_VALUE}:3000 mapping (Docker would bind 0.0.0.0)"
  fi
  if grep -E '[-"'"'"'[:space:]]0\.0\.0\.0[:0-9]' "$CI" >/dev/null; then
    fail "ci.yml publishes a 0.0.0.0 bind"
  fi
fi

# Base compose: if the app service ever grows a host port, it must be loopback.
if [ -f "$COMPOSE" ]; then
  if awk '
    BEGIN {app=0}
    /^[[:space:]]+app:[[:space:]]*$/ {app=1; next}
    app && /^[[:space:]]+[A-Za-z0-9_]+:[[:space:]]*$/ && !/^[[:space:]]+ports:[[:space:]]*$/ {app=0}
    app {print}
  ' "$COMPOSE" | grep -E '0\.0\.0\.0|-[^[:alnum:]]*[0-9]+:3000' >/dev/null; then
    # Allow explicit 127.0.0.1 mappings; reject anything else that publishes 3000.
    if awk '
      BEGIN {app=0}
      /^[[:space:]]+app:[[:space:]]*$/ {app=1; next}
      app && /^[[:space:]]+[A-Za-z0-9_]+:[[:space:]]*$/ && $1 != "ports:" {app=0}
      app {print}
    ' "$COMPOSE" | grep -E '0\.0\.0\.0|[- ][0-9]+:3000' | grep -v '127.0.0.1' >/dev/null; then
      fail "docker-compose.yml app service publishes a non-loopback port"
    fi
  fi
fi

printf 'ok: app bind is pinned to 127.0.0.1\n'
