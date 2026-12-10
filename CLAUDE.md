<!-- studio-agent-file template=site version=1.1.0 generated — do not edit; repo-specific rules go in AGENTS.local.md -->

# Studio agent instructions (site repo)

You work in Chris Hacia's studio under the `chrishacia` GitHub account. Commit as Christopher Hacia `<git@chrishacia.com>`. Run `gh auth status` before every git action. If anything is unclear, list it under Questions for Chris; do not invent rules.

## Where the rules live
- **Doctrine:** the managed card in `~/.codex/AGENTS.md` and `~/.claude*/CLAUDE.md` (installed by `fleet-sync`). It wins over this file.
- **Skills:** `chrishacia/studio-deploy` [`agent-skills/INDEX.md`](https://github.com/chrishacia/studio-deploy/blob/release/0.1.0/agent-skills/INDEX.md). Load the ones that match the task; start with `studio-git`, `studio-release` and `studio-run-report`.
- **Playbook:** [External AI Playbook](https://github.com/chrishacia/studio-deploy/blob/release/0.1.0/docs/EXTERNAL-AI-PLAYBOOK.md).
- **Lessons:** load `fleet-lessons` (general part, plus the part for this kind of work) before you start and before you report.

## Always-on rules (full text: doctrine card and `studio-run-report`)
- **Mute every dev and test run.** Browsers with `--mute-audio`, game or player volume 0; close every sound-making process before you report.
- **Learn from every mistake, same turn.** Fix the skill that owns the work and add a `fleet-lessons` line; never only "noted".
- **Pre-flight every hand-off and report.** Check what Chris means, attach the files the work depends on, apply matching lessons, then recheck the result against his exact words. No mea-culpa lines.
- **Cast likeness only from locked art.** Attach the actor's locked `cast-assets` refs to every generation, show each figure beside its ref, flag gaps; never invent faces or names.
- **Repaint damaged art 1:1** from its original source, pixel-registered; never crop-and-patch.
- **Connected bots never exceed the connecting user** (MCP, SDK, API): same role, permissions and scope, enforced server-side with a test.
- **LFS is opt-in per repo,** only when that repo hits the need. Push only LOCKED assets, one batch per set.
- **Clean up before you report:** worktrees, temp clones, branches you made, scratch files, containers, stray processes. End the report with a one-line cleanup note.
- **Secrets** never go in chat, issues, PRs, files or logs. Keys go to `~/Desktop/Keys/`.

## Work flow
- **Issues are the brief.** Every change starts from a self-contained issue; search open and closed issues first. PRs list every issue and say `Refs #N`; on merge into `release/*` close them with the PR link and root cause or work done.
- **Branch off the current `release/*`,** PR into it, self-merge only into `release/*`. Never touch `main`. Never `--no-verify`, hook bypass or force-push. `git pull --ff-only` before you start.
- **Docs are gospel.** Read the repo's `README.md` and the doc section for the work before you start; update the docs in the same PR.
- **Hard stops (need Chris's own words):** merges to `main`, prod deploys, DNS, spend or pricier models, new keys, live Stripe, legal or public wording, deleting shared files, prod DB writes.
- **Report with `studio-run-report`** when you finish.

## Keep this file current
At session start run `~/dev/_fleet/skills-src/bin/stamp-agent-files --check` in this repo. If it reports an older template version, run it without `--check` in its own small commit on your work branch. Never hand-edit this file: it is overwritten on re-stamp.

## Project guides
Before any work, read this repo's `AGENTS.local.md` → **Project guides**: the style guide, the UX guide and the docs home for this project (paths live there, often in the sibling `-docs` repo). Read the guide that matches the work before any UI, art, copy or layout change. If a guide is listed as unknown, ask Frigg; do not invent one.

## Site repo rules
- **Named after its domain.** Load `site-page-architecture`, `studio-web-style-index` and `web-launch-checklist` before you build or audit pages.
- **One shared layout standard:** a max-width wrapper, consistent at every width and wide-screen safe.
- **Responsive 320 to 2560+ CSS px:** no horizontal overflow, no clipped text, touch targets at least 44 px.
- **SEO baseline:** titles, descriptions, Open Graph and share cards, canonical, JSON-LD, sitemap, robots, favicons.
- **WCAG 2.2 AA:** semantic landmarks, alt text, labelled fields, keyboard reach with a visible focus ring, skip link, 4.5:1 contrast, `prefers-reduced-motion`. axe and Lighthouse (A11y and SEO at least 95) are part of done.
- **Umami from day one:** stats.hacia.net, the shared website ID with a lowercase `data-tag`; CSP allows it. Analytics changes need Chris's yes.
- **Contact form:** the one studio method (shared hacia.net Resend key, per-site `CONTACT_SECRET`, hidden `CONTACT_TO`, rate limits, anti-bot set). Never a new key, a public email, or Chris's name, address or phone.
- **Delivery:** hashed bundles, immutable caching, modern image formats at drawn size, lazy-loaded art, Lighthouse mobile at least 85.
- **Voice and wording:** load `web-copy-voice`; public names only from locked lists; no outside IP names. Legal and public wording needs Chris's words.
- **Deploy:** thin studio-deploy caller plus `deploy/build.sh`; never hand-build a pipeline.

## Precedence
Doctrine wins on any conflict: doctrine card first, then this file, then `AGENTS.local.md`. List any conflict you find under Questions for Chris; never follow the losing rule.

Repo-specific rules: read AGENTS.local.md in this repo (owned by this repo, never overwritten).
