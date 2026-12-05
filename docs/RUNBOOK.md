# devholm runbook

Operational notes for this repo. Add deploy, backup and recovery steps here as they are documented.

## CI standard (Actions minutes)

Owner: Thor · DevOps. Set 2026-11-28 after Chris asked to stop spending money on Actions every month
(30-day audit: about 48.6k Linux minutes, roughly $365). Applies to every repo the same way:

1. **Full gate only on pull requests into `main`.** Docker builds, Playwright or e2e, coverage and heavy
   suites run there (and on manual `workflow_dispatch` where the repo has one), and nowhere else.
2. **Light CI on `release/*`.** Pull requests into `release/*` and pushes to `release/*` run lint and unit
   tests only. Heavy suites wait for the release PR into `main`.
3. **Cancel superseded runs on PR workflows only.** `concurrency` is keyed by workflow plus PR number with
   `cancel-in-progress` true only for `pull_request`. Never on pushes to `main` and never on deploy workflows.
4. **`retention-days: 3`** on every `upload-artifact`.
5. **No bare push triggers.** No `push: ['**']` and no `push:` without a branch list; push triggers name
   `main` and `release/**` (or tags) only.
6. **Required check names do not change.** If a job must not run on a path, keep the job and its `name:` and make
   it a fast no-op, because a skipped or missing required check blocks merges or releases. Do not rename jobs
   without reading branch protection / rulesets first.
7. **One run per change.** No reruns or run loops to hunt for green; fix, push once, look.

### devholm: what this repo does (transit-only CI, #167)

- **Base:** `release/analytics-2026-11-28`. It reaches `main` with the release PR.
- **CI is transit-only.** `ci.yml` (**CI/CD Pipeline**) runs fast checks on mocked data/services only:
  loopback-bind, changes, lint, mock-only unit tests, build (dummy env), security.
  Every job has a hard `timeout-minutes` (5–15 min). No `services:` blocks, no real
  Postgres/Redis, no compose stacks, no browser/E2E suites, no image builds, no deploys.
- **Removed from CI:** `postgres-integration`, `e2e-tests`, `docker` (image build/push),
  `deploy`, `sync-framework`. They run in `pnpm local:full` (below) unchanged in what they test.
- **Required checks note:** the old `main` ruleset listed **E2E Tests** as required. That job no
  longer exists in CI — update the ruleset when this lands, or the release PR into `main` will
  wait on a check that never runs. Remaining job names are unchanged.
- `ci.yml` triggers are unchanged: PRs into `main` or `develop` and pushes to `main` or `develop`,
  with a docs-only `paths-ignore`. There is no PR or push trigger for `release/*`.
- Workflow-level concurrency, keyed by workflow plus PR number or SHA: superseded **PR** runs are
  cancelled, every `main` push runs to completion.
- Artifact retention is 3 days (coverage report, security audit report); the one-day `build-output`
  artifact is already shorter.
- `release.yml` and `recover-admin.yml` are manual-dispatch only; timeouts added, otherwise untouched.

### Production deploys: PAUSED (#167)

Prod deploys for devholm pause until `chrishacia/studio-deploy` ships. Thor runs any interim
deploy by hand from the server — never from CI. The old `deploy` job is deleted from `ci.yml`;
the standalone `recover-admin.yml` stays until studio-deploy ships (manual dispatch only).

### Local full run: `pnpm local:full`

The heavy suites CI no longer runs, in one foreground command. See `scripts/local-ci.sh`.

**Prereqs:** Node >= 22.12.0, pnpm, Docker with a running daemon,
Playwright browsers (`pnpm exec playwright install`).

**Command:**

```sh
pnpm local:full                 # everything
pnpm local:full --skip e2e      # skip stages: fast db integration build image compose e2e sync-drift
pnpm local:down                 # stop/remove only what a previous run started
pnpm local:clean                # --down plus remove .local-ci/ artifacts
```

**What it runs, in order:**

1. `fast` — plugin registry, ESLint, type-check, mock-only unit tests with coverage
   (`test:unit:ci`: the three DB-backed unit files below are excluded here).
2. `db` — owned Postgres test container (`scripts/test-db-container.sh up`,
   `127.0.0.1:45433`), schema reset, `db:migrate`, `db:seed:bootstrap`.
3. `integration` — `test:postgres:all:ci`, `test:plugin-lifecycle:pg:ci`, `test:runtime:gates`,
   plus the DB-backed unit files excluded from `fast` (run unchanged):
   `plugin-versioning-acceptance`, `plugin-versioning-lockfile`,
   `url-shortener-plugin-foundation`.
4. `build` — production `pnpm build`.
5. `image` — `docker build` tagged with the commit sha (never pushed).
6. `compose` — app + postgres stack up on `127.0.0.1:5292` / `127.0.0.1:5293`
   (generated override in `.local-ci/`, removed afterwards), `/api/health` check, then down.
7. `e2e` — same suites as `test:e2e:ci` (Firefox smoke + Chromium URL-shortener + full suite)
   against a Playwright-managed server on `localhost:5291` (hostname, not 127.0.0.1: the e2e session cookie is scoped to domain `localhost`). The repo Playwright config pins its
   own webServer to `:3000`, so the run generates a wrapper config in `.local-ci/` (same projects,
   overridden `baseURL`/`webServer`); no repo config file is touched.
8. `sync-drift` — framework drift report vs `upstream/main`, dry-run only: never commits or pushes.
   A real framework sync stays a manual Thor action on `main`.

**Reset / clean:** the script is self-cleaning — Ctrl-C (or any failure) runs
`docker compose down -v --remove-orphans` for the stack it started and removes the owned test
container (unless `DEVHOLM_KEEP_TEST_DB=true`); the e2e server is a Playwright child and dies with
the run. After an unclean kill: `pnpm local:down` (containers/volumes), `pnpm local:clean` (also
deletes `.local-ci/` artifacts). Artifacts (generated compose file, wrapper Playwright config,
image tag) live in `.local-ci/` (gitignored).

**Ports (dev/test use 5291+ on loopback only):** test DB `127.0.0.1:45433`, E2E app (`localhost`, loopback)
`localhost:5291`, compose app `127.0.0.1:5292`, compose postgres `127.0.0.1:5293`.
Override with `DEVHOLM_LOCAL_E2E_PORT`, `DEVHOLM_LOCAL_COMPOSE_APP_PORT`,
`DEVHOLM_LOCAL_COMPOSE_PG_PORT`.

### CI vs local vs server driver

| Concern                              | CI (`ci.yml`)   | Local (`pnpm local:full`)        | Server driver (studio-deploy, when it ships) |
| ------------------------------------ | --------------- | -------------------------------- | -------------------------------------------- |
| Lint / type-check                    | yes             | yes (`fast`)                     | no                                           |
| Unit tests (mocks)                   | yes             | yes (`fast`)                     | no                                           |
| Postgres integration + runtime gates | no              | yes (`db` + `integration`)       | no (validates migrations instead)            |
| Production build                     | yes (dummy env) | yes (`build`)                    | yes (sha-tagged image)                       |
| Docker image build                   | no              | yes, no push (`image`)           | yes, sha-tagged                              |
| Compose stack                        | no              | yes, health-checked (`compose`)  | no (release dirs, not compose)               |
| Playwright E2E                       | no              | yes (`e2e`)                      | yes (gate before traffic switch)             |
| Framework sync                       | no              | drift report only (`sync-drift`) | n/a                                          |
| Deploy to prod                       | no (paused)     | no                               | yes (Chris-gated)                            |

### Checking the standard

`actionlint` every workflow before pushing. Look at `gh run list` for the repo once a week; a workflow with
more than a few runs a day, a run over 10 minutes, or an artifact with more than 3 days of retention is a bug
to fix in the workflow, not something to rerun. Full policy lives in Thor's DevOps notes (Brain `Areas/DevOps/`).
