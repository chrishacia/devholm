#!/usr/bin/env bash
# =============================================================================
# local-ci.sh — one-command local run for the heavy suites CI no longer runs.
# (doctrine v3.59 transit-only Actions, issue #167)
#
# Usage:
#   pnpm local:full                 # everything below
#   pnpm local:full --skip e2e      # skip one or more stages (comma-separated)
#   bash scripts/local-ci.sh --down # stop/remove only what a previous run started
#   bash scripts/local-ci.sh --clean # --down plus remove local artifacts
#
# Stages: fast → db → integration → build → image → compose → e2e → sync-drift
#
# Guarantees:
#   - foreground only; Ctrl-C stops everything (trap brings down the compose stack
#     and test container this script started; the e2e server is owned by Playwright)
#   - `docker compose down -v --remove-orphans` for the compose stack it started
#   - artifacts stay inside the repo under .local-ci/ (gitignored)
#   - dev/test ports 5291+ only, all on loopback:
#       127.0.0.1:45433  owned Postgres test container (scripts/test-db-container.sh)
#       localhost:5291   E2E app server (PLAYWRIGHT_BASE_URL; localhost, not 127.0.0.1,
#                          so the localhost-scoped e2e session cookie is sent)
#       127.0.0.1:5292   compose app (local-ci override only)
#       127.0.0.1:5293   compose postgres (local-ci override only)
# =============================================================================

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

ARTIFACT_DIR="$ROOT_DIR/.local-ci"
mkdir -p "$ARTIFACT_DIR"

SKIP_LIST=""
MODE="run"
EXPECT_SKIP_VALUE="false"
for arg in "$@"; do
  if [ "$EXPECT_SKIP_VALUE" = "true" ]; then
    SKIP_LIST="$arg"
    EXPECT_SKIP_VALUE="false"
    continue
  fi
  case "$arg" in
    --skip=*) SKIP_LIST="${arg#--skip=}" ;;
    --skip) EXPECT_SKIP_VALUE="true" ;;
    --down) MODE="down" ;;
    --clean) MODE="clean" ;;
    -h|--help)
      sed -n '2,30p' "$0"
      echo ""
      echo "Stages: fast db integration build image compose e2e sync-drift"
      exit 0
      ;;
    *)
      echo "Unknown argument: $arg (try --help)" >&2
      exit 2
      ;;
  esac
done
if [ "$EXPECT_SKIP_VALUE" = "true" ]; then
  echo "--skip needs a value, e.g. --skip e2e or --skip=e2e,image" >&2
  exit 2
fi
# Tolerate space-separated lists: `--skip "e2e image"`.
SKIP_LIST="$(printf '%s' "$SKIP_LIST" | tr ' ' ',')"

should_skip() {
  local stage="$1"
  case ",$SKIP_LIST," in
    *",all,"*) return 0 ;;
    *",$stage,"*) return 0 ;;
    *) return 1 ;;
  esac
}

E2E_PORT="${DEVHOLM_LOCAL_E2E_PORT:-5291}"
COMPOSE_APP_PORT="${DEVHOLM_LOCAL_COMPOSE_APP_PORT:-5292}"
COMPOSE_PG_PORT="${DEVHOLM_LOCAL_COMPOSE_PG_PORT:-5293}"
COMPOSE_PROJECT="devholm-local-ci"
COMPOSE_OVERRIDE_FILE="$ARTIFACT_DIR/docker-compose.local-ci.yml"

TEST_DB_URL="postgresql://test:test@127.0.0.1:45433/test"

OWNED_TEST_DB_STARTED="false"
COMPOSE_STARTED="false"

log() {
  printf '\n==> %s\n' "$*"
}

cleanup() {
  local code=$?
  # The e2e server is a child of the Playwright run (managed webServer), so it dies
  # with it; nothing script-owned to kill here beyond compose and the test DB.
  if [ "$COMPOSE_STARTED" = "true" ]; then
    echo "Bringing down compose stack started by this run..."
    docker compose -f "$COMPOSE_OVERRIDE_FILE" \
      -p "$COMPOSE_PROJECT" down -v --remove-orphans || true
  fi
  if [ "$OWNED_TEST_DB_STARTED" = "true" ] && [ "${DEVHOLM_KEEP_TEST_DB:-false}" != "true" ]; then
    echo "Removing owned Postgres test container..."
    bash scripts/test-db-container.sh down || true
  fi
  if [ "$code" -ne 0 ] && [ "$MODE" = "run" ]; then
    echo "local-ci failed (exit $code). Artifacts: $ARTIFACT_DIR" >&2
  fi
}
trap cleanup EXIT INT TERM

compose_down_only() {
  if [ -f "$COMPOSE_OVERRIDE_FILE" ]; then
    docker compose -f "$COMPOSE_OVERRIDE_FILE" \
      -p "$COMPOSE_PROJECT" down -v --remove-orphans || true
  fi
  bash scripts/test-db-container.sh down || true
  if [ -n "${1:-}" ] && [ "$1" = "clean" ]; then
    rm -rf "$ARTIFACT_DIR"
    echo "Removed $ARTIFACT_DIR"
  fi
}

if [ "$MODE" = "down" ]; then
  compose_down_only
  exit 0
fi
if [ "$MODE" = "clean" ]; then
  compose_down_only clean
  exit 0
fi

# ---------------------------------------------------------------- prereqs ---
log "Checking prerequisites"
command -v node >/dev/null || { echo "node is required" >&2; exit 1; }
command -v pnpm >/dev/null || { echo "pnpm is required" >&2; exit 1; }
command -v docker >/dev/null || { echo "docker is required" >&2; exit 1; }
docker info >/dev/null 2>&1 || { echo "docker daemon is not reachable" >&2; exit 1; }

# -------------------------------------------------------------------- fast ---
if ! should_skip fast; then
  log "Stage fast: registry, lint, typecheck, mock-only unit tests"
  pnpm plugins:generate
  pnpm lint
  pnpm type-check
  env -u DATABASE_URL -u PHASE2_TEST_DATABASE_URL \
    PHASE2_REQUIRE_POSTGRES_INTEGRATION= pnpm test:unit:ci
else
  log "Stage fast: SKIPPED"
fi

# ---------------------------------------------------------------------- db ---
if ! should_skip db; then
  log "Stage db: owned Postgres test container + migrations + bootstrap seeds"
  if bash scripts/test-db-container.sh up; then
    OWNED_TEST_DB_STARTED="true"
  else
    echo "Owned test container could not be started; reusing database at $TEST_DB_URL" >&2
  fi
  export DATABASE_URL="$TEST_DB_URL"
  export DATABASE_HOST="127.0.0.1"
  export DATABASE_PORT="45433"
  export DATABASE_NAME="test"
  export DATABASE_USER="test"
  export DATABASE_PASSWORD="test"
  export PHASE2_REQUIRE_POSTGRES_INTEGRATION="true"
  export PHASE2_TEST_DATABASE_URL="$TEST_DB_URL"
  export NEXTAUTH_URL="http://localhost:3000"
  export NEXTAUTH_SECRET="test-secret"
  export ADMIN_EMAIL="admin@example.test"
  export ADMIN_PASSWORD="e2e-test-password-change-me"
  node --import tsx/esm -e "import knex from 'knex'; const db = knex({ client: 'pg', connection: process.env.DATABASE_URL }); await db.raw('DROP SCHEMA IF EXISTS public CASCADE'); await db.raw('CREATE SCHEMA public'); await db.destroy();"
  pnpm db:migrate
  pnpm db:seed:bootstrap
else
  log "Stage db: SKIPPED"
fi

# ------------------------------------------------------------ integration ---
if ! should_skip integration; then
  log "Stage integration: postgres suites + runtime gates (moved out of CI)"
  export DATABASE_URL="${DATABASE_URL:-$TEST_DB_URL}"
  export PHASE2_REQUIRE_POSTGRES_INTEGRATION="true"
  export PHASE2_TEST_DATABASE_URL="${PHASE2_TEST_DATABASE_URL:-$TEST_DB_URL}"
  export NEXTAUTH_URL="${NEXTAUTH_URL:-http://localhost:3000}"
  export NEXTAUTH_SECRET="${NEXTAUTH_SECRET:-test-secret}"
  export ADMIN_EMAIL="${ADMIN_EMAIL:-admin@example.test}"
  export ADMIN_PASSWORD="${ADMIN_PASSWORD:-e2e-test-password-change-me}"
  pnpm test:postgres:all:ci
  pnpm test:plugin-lifecycle:pg:ci
  pnpm test:runtime:gates
  # DB-backed unit files excluded from `fast`/`test:unit:ci`; run here unchanged.
  # Serialized like `test:postgres:all:ci`: these files share tables (e.g. the
  # acceptance suite wipes plugin_update_history) and race under file parallelism.
  pnpm exec vitest run --maxWorkers=1 --fileParallelism=false \
    src/test/plugin-versioning-acceptance.test.ts \
    src/test/plugin-versioning-lockfile.test.ts \
    src/user/extensions/plugins/url-shortener/tests/url-shortener-plugin-foundation.test.ts
else
  log "Stage integration: SKIPPED"
fi

# ------------------------------------------------------------------- build ---
if ! should_skip build; then
  log "Stage build: production build"
  rm -rf .next
  pnpm build
else
  log "Stage build: SKIPPED"
fi

# ------------------------------------------------------------------- image ---
if ! should_skip image; then
  log "Stage image: docker image build (no push; moved out of CI)"
  IMAGE_TAG="devholm-local-ci:$(git rev-parse --short HEAD 2>/dev/null || echo dev)"
  docker build \
    --build-arg "COMMIT_SHA=$(git rev-parse HEAD 2>/dev/null || echo local)" \
    --build-arg "REPO_SLUG=local/devholm-local-ci" \
    -t "$IMAGE_TAG" .
  echo "$IMAGE_TAG" > "$ARTIFACT_DIR/image-tag.txt"
  echo "Built $IMAGE_TAG (not pushed)"
else
  log "Stage image: SKIPPED"
fi

# ----------------------------------------------------------------- compose ---
if ! should_skip compose; then
  log "Stage compose: stack up on 5292/5293, health check, then down"
  # Standalone file (NOT an override of docker-compose.yml): compose MERGES
  # `ports` across -f files, which would drag in the base file's 5432 mapping.
  cat > "$COMPOSE_OVERRIDE_FILE" << EOF
# Generated by scripts/local-ci.sh — DO NOT EDIT. Local-run only.
# Keeps dev/test ports on 5291+ loopback; never touches prod ports.
services:
  app-local-ci:
    build:
      context: $ROOT_DIR
      dockerfile: Dockerfile
    ports:
      - "127.0.0.1:${COMPOSE_APP_PORT}:3000"
    environment:
      - NODE_ENV=production
      - DATABASE_URL=postgresql://postgres:postgres@postgres-local-ci:5432/mysite
      - NEXTAUTH_URL=http://127.0.0.1:${COMPOSE_APP_PORT}
      - NEXTAUTH_SECRET=local-ci-secret-not-for-production
      - AUTH_SECRET=local-ci-secret-not-for-production
    networks:
      - internal
    healthcheck:
      test:
        [
          'CMD',
          'node',
          '-e',
          "require('http').get('http://localhost:3000/api/health', (r) => process.exit(r.statusCode === 200 ? 0 : 1)).on('error', () => process.exit(1))",
        ]
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 30s
  postgres-local-ci:
    image: postgres:16-alpine
    environment:
      - POSTGRES_USER=postgres
      - POSTGRES_PASSWORD=postgres
      - POSTGRES_DB=mysite
    volumes:
      - pgdata-local-ci:/var/lib/postgresql/data
    ports:
      - "127.0.0.1:${COMPOSE_PG_PORT}:5432"
    networks:
      - internal
    healthcheck:
      test: ['CMD-SHELL', 'pg_isready -U postgres -d mysite']
      interval: 10s
      timeout: 5s
      retries: 5
      start_period: 10s
volumes:
  pgdata-local-ci:
networks:
  internal:
    driver: bridge
EOF
  docker compose -f "$COMPOSE_OVERRIDE_FILE" \
    -p "$COMPOSE_PROJECT" up -d --remove-orphans
  COMPOSE_STARTED="true"
  READY=""
  for _ in $(seq 1 30); do
    if curl -sS --max-time 5 -o /dev/null -w "%{http_code}" \
      "http://127.0.0.1:${COMPOSE_APP_PORT}/api/health" 2>/dev/null | grep -q 200; then
      READY="yes"
      break
    fi
    sleep 5
  done
  if [ -z "$READY" ]; then
    echo "Compose app did not become healthy on :${COMPOSE_APP_PORT}" >&2
    docker compose -f "$COMPOSE_OVERRIDE_FILE" \
      -p "$COMPOSE_PROJECT" logs --tail 50 || true
    exit 1
  fi
  echo "Compose stack healthy on 127.0.0.1:${COMPOSE_APP_PORT}"
  docker compose -f "$COMPOSE_OVERRIDE_FILE" \
    -p "$COMPOSE_PROJECT" down -v --remove-orphans
  COMPOSE_STARTED="false"
else
  log "Stage compose: SKIPPED"
fi

# --------------------------------------------------------------------- e2e ---
if ! should_skip e2e; then
  log "Stage e2e: Playwright against local server on localhost:${E2E_PORT}"
  export DATABASE_URL="${DATABASE_URL:-$TEST_DB_URL}"
  export DATABASE_HOST="127.0.0.1"
  export DATABASE_PORT="45433"
  export DATABASE_NAME="test"
  export DATABASE_USER="test"
  export DATABASE_PASSWORD="test"
  export NEXTAUTH_URL="http://localhost:${E2E_PORT}"
  export NEXTAUTH_SECRET="${NEXTAUTH_SECRET:-test-secret}"
  export ADMIN_EMAIL="${ADMIN_EMAIL:-admin@example.test}"
  export ADMIN_PASSWORD="${ADMIN_PASSWORD:-e2e-test-password-change-me}"
  # localhost (not 127.0.0.1): e2e specs bind the auth cookie to domain localhost.
  export PLAYWRIGHT_BASE_URL="http://localhost:${E2E_PORT}"
  # The repo config pins webServer to :3000, which breaks the 5291+ rule, so the
  # local run generates a wrapper config: same suites/projects, server managed by
  # Playwright itself on localhost:${E2E_PORT}. No repo config file is modified.
  E2E_CONFIG="$ARTIFACT_DIR/playwright.local-ci.config.ts"
  cat > "$E2E_CONFIG" << EOF
import { defineConfig } from '@playwright/test';
import base from '../playwright.config';

const baseConfig = base as unknown as Record<string, unknown>;
const baseUse = (baseConfig.use ?? {}) as Record<string, unknown>;

// eslint-disable-next-line no-restricted-exports
export default defineConfig({
  ...(baseConfig as object),
  // testDir in the base config is relative to the repo root; the wrapper lives
  // in .local-ci/, so re-anchor it absolutely.
  testDir: '$ROOT_DIR/e2e',
  use: { ...baseUse, baseURL: 'http://localhost:${E2E_PORT}' },
  webServer: {
    command: 'PORT=${E2E_PORT} pnpm dev',
    url: 'http://localhost:${E2E_PORT}/api/health',
    reuseExistingServer: false,
    timeout: 180000,
  },
});
EOF
  pnpm exec playwright test -c "$E2E_CONFIG" e2e/smoke.spec.ts --project=firefox --reporter=line
  pnpm exec playwright test -c "$E2E_CONFIG" e2e/url-shortener.spec.ts --project=chromium --reporter=line
  pnpm exec playwright test -c "$E2E_CONFIG" --reporter=line
else
  log "Stage e2e: SKIPPED"
fi

# -------------------------------------------------------------- sync-drift ---
if ! should_skip sync-drift; then
  log "Stage sync-drift: framework drift report (dry-run only, never pushes)"
  if git remote get-url upstream >/dev/null 2>&1; then
    git fetch upstream main --depth=1 2>/dev/null && {
      echo "Files differing from upstream/main outside framework-safe paths:"
      git diff --name-only upstream/main...HEAD -- . ':(exclude)src/user/' \
        ':(exclude).github/' ':(exclude)nginx/' 2>/dev/null | head -30 || true
      echo "(Manual framework sync stays a Thor action on main; this stage never commits or pushes.)"
    } || echo "Upstream fetch failed (offline?); sync-drift skipped gracefully."
  else
    echo "No 'upstream' remote configured; sync-drift skipped gracefully."
  fi
else
  log "Stage sync-drift: SKIPPED"
fi

log "local:full completed successfully"
