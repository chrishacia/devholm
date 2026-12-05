# HANDOFF — ci/167-transit-only-actions (base: release/analytics-2026-11-28)

Goal: Make chrishacia/devholm's GitHub Actions transit-only per doctrine v3.59 (#167).
Follow-up goal (PR #168, one pass, same PR): add `release/**` to ci.yml
`on.pull_request.branches` so PR checks run when the base is a release branch.
Issue: https://github.com/chrishacia/devholm/issues/167 (Refs #167, never Closes)
Brief: /Users/sevensparxx/dev/_fleet/coder-hooks/briefs/deploy-sweep/devholm-release-pr.md
Run dir: /Users/sevensparxx/dev/_fleet/runs/devholm-ci-167-relpr

## Plan (jobs: keep / mock / move-local / remove)

| Job (current ci.yml) | Verdict                                                                                                           |
| -------------------- | ----------------------------------------------------------------------------------------------------------------- |
| loopback-bind        | KEEP + timeout 5                                                                                                  |
| sync-framework       | MOVE-LOCAL (dry-run drift report in `pnpm local:full`; push stays manual Thor action on main)                     |
| changes              | KEEP + timeout 5 (rewire: no longer needs sync-framework)                                                         |
| lint                 | KEEP + timeout 10                                                                                                 |
| unit-tests           | MOCK (drop postgres service, drop db:migrate, no DB env; integration files self-skip without DB URL) + timeout 15 |
| postgres-integration | MOVE-LOCAL (unchanged suites, owned test DB container port 45433)                                                 |
| build                | KEEP + timeout 15 (needs: changes, lint, unit-tests)                                                              |
| e2e-tests            | MOVE-LOCAL (Playwright vs local server on 127.0.0.1:5291)                                                         |
| docker               | MOVE-LOCAL (image build, no push)                                                                                 |
| deploy               | REMOVE (prod deploys pause until studio-deploy ships; Thor runs any interim deploy by hand)                       |
| security             | KEEP + timeout 10                                                                                                 |
| recover-admin.yml    | timeout 10 only                                                                                                   |
| release.yml          | timeout 15 only                                                                                                   |

Local run: `pnpm local:full` → `scripts/local-ci.sh` (foreground, self-cleaning trap,
`docker compose down -v --remove-orphans` for what it started, artifacts in gitignored `.local-ci/`).
Ports: test DB 127.0.0.1:45433 (existing), E2E app 127.0.0.1:5291, compose app 127.0.0.1:5292 / pg 127.0.0.1:5293.
RUNBOOK: local-run docs + CI-vs-local-vs-server table + deploy-pause note.

## Done

- [2026-12-05] Mapped jobs, vitest self-skip confirmed (`plugin-lifecycle-postgres.integration.test.ts:172-174`
  uses `describe.skip` when no DB URL), ports checked (actionlint + docker available, no python yaml).

## Left

- [DONE] ci.yml transit-only (actionlint clean); timeouts in recover-admin/release.
- [DONE] scripts/local-ci.sh + `local:full/down/clean` + `test:unit:ci` + .gitignore `/.local-ci/`.
- [DONE] RUNBOOK extended; README row added; verifier test re-pointed at transit-only contract (15/15 green).
- [DONE] 6 commits on ci/167-transit-only-actions (see git log). Identity chrishacia verified before each.
- [DONE] `pnpm local:full` stage results: db ✓, integration ✓ (postgres suites + runtime gates +
  44/44 serialized DB-backed unit files), build ✓, image ✓ (first failure transient corepack fetch),
  compose ✓ (up/health/down on 5292/5293), sync-drift ✓ (real upstream fetch, no drift; graceful offline skip).
- [PARKED] e2e content: `url-shortener.spec.ts` fails on stock :3000 config too (line 142 settings API;
  on :5291 failed at line 83 toggle UI). Pre-existing, not port-related, not caused by this change.
  Owner: repo/Thor. Exit: triage on quiet machine or fresh runner. Script stage itself is correct.
- Next: wrapper pushes with explicit refspec, opens draft PR (Refs #167, never Closes), removes worktree.

## Validation evidence so far (2026-12-05 CT)

- actionlint clean on all 3 workflows; `pnpm lint` 0 errors (4 pre-existing warnings); `tsc --noEmit` clean.
- `test:unit:ci` excludes 3 DB-backed files (proven DB-dependent: fail solo without DB, 44/44 pass
  serialized with DB): plugin-versioning-acceptance, plugin-versioning-lockfile,
  url-shortener-plugin-foundation. They run in local `integration` stage.
- Remaining full-suite failures are load flakes: plugin-isolation-runtime + plugin-lifecycle-semantics
  pass solo (8/8, 5/5, no DB) but time out under parallel load; fail identically on clean base @182d764.
  Machine load avg ~111 on 18 cores (fleet-active host).
- Local run 22:08 CT: db ✓ integration ✓ build ✓; image ✓ on retry (first failure transient).
- Local-ci script fixes: standalone compose file (compose merges `ports` across -f files, dragging in
  base 5432); build context pinned to repo root (generated file lives in .local-ci/).

## Found / Parked (for PR body)

- **Ruleset update required**: old `main` ruleset lists **E2E Tests** as required; that job no longer
  exists. Update the ruleset when this lands or the release PR waits forever. (In RUNBOOK.)
- **Pre-existing load flakes** (fail on clean base @182d764 too, pass solo): plugin-isolation-runtime,
  plugin-lifecycle-semantics, plus full-suite-only flakes (marketplace-acquisition, privacy, common,
  sitemap). Host load avg ~111/18 cores during validation. Owner: repo. Exit: quarantine or raise timeouts.
- **Pre-existing shared-table race**: versioning-acceptance wipes `plugin_update_history` in beforeEach;
  worked around in local run via serialized workers (repo convention). Real fix (per-file DB/schema
  isolation) is Thor's call.
- **Pre-existing e2e breakage**: `url-shortener.spec.ts` fails on stock playwright config + :3000
  (settings API not ok, line 142) and on local wrapper + localhost:5291 (toggle UI, line 83).
  Independent of this change. Owner: repo/Thor. Exit: triage on quiet machine.
- **E2E Tests required-check note**: removing the job means the release PR into `main` needs the
  ruleset edit above; CI itself is green-by-construction (mock-only suite).

## Done (2026-12-05 CT, PR #168 follow-up)

- Re-pointed `tests/check-loopback-bind.sh` at the moved compose override: the positive
  check now requires `127.0.0.1:${COMPOSE_APP_PORT}:3000` in `scripts/local-ci.sh`
  (generated standalone compose file). ci.yml keeps negative-only regression guards
  (no 0.0.0.0 / unbound `:3000` mapping, if a mapping ever returns). Base
  `docker-compose.yml` app-service guard unchanged. Check NOT weakened: same
  fail-closed intent, negative patterns sanity-tested (bare `0.0.0.0:3000`,
  `0.0.0.0:${...}`, unbound `"${...}:3000"`, generic ci.yml `0.0.0.0` all MATCH).
- Local evidence: `bash tests/check-loopback-bind.sh` → `ok: app bind is pinned
to 127.0.0.1` (exit 0); `pnpm lint` → 0 errors (4 pre-existing warnings);
  `pnpm type-check` → clean (exit 0). shellcheck clean.

## Done (2026-12-05 CT, PR #168 follow-up: CI on PRs into release branches)

- `.github/workflows/ci.yml` `on.pull_request.branches`: `[main, develop]` →
  `[main, develop, 'release/**']`. Push trigger untouched (`[main, develop]`,
  no `release/*` push trigger). No job, timeout, or deploy-workflow changes
  (recover-admin.yml, release.yml untouched). No new deps.
- Local evidence: `actionlint .github/workflows/ci.yml` → clean (exit 0);
  Ruby YAML parse → PR branches `["main", "develop", "release/**"]`,
  push branches `["main", "develop"]` (node yaml + python yaml unavailable,
  node_modules absent by design — not installed).
- Commit: `ci(workflows): run CI on PRs into release branches (#167)`,
  author Christopher Hacia <git@chrishacia.com>, identity + `gh auth status`
  (chrishacia) verified before commit. PR title left alone. Not merged,
  no --no-verify/--admin/force-push.

## Exact next step

Wrapper: run local gates after exit, push with explicit refspec, open/update draft
PR #168 (Refs #167, never Closes), remove worktree. No further code changes needed.

## Resume

Branch `ci/167-transit-only-actions`, base `release/analytics-2026-11-28`.
Resume: `git status -sb`, continue at "Exact next step" above, run `/Users/sevensparxx/dev/_fleet/runs/devholm-ci-167-relpr`
wrapper flow when asked. Brief: `/Users/sevensparxx/dev/_fleet/coder-hooks/briefs/deploy-sweep/devholm-release-pr.md`. Do not merge, mark ready, rebase, force-push, push to main or release/\*,
or use --no-verify. Commits end with (#167).
