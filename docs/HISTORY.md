# DevHolm history

What was broken or missing, and how it got better. Newest first; one heading per feature or problem.

## Analytics records and the 180-day clean-up

**Now:** being built · in the release branch, not live

| Date       | From                                                       | To                                                              | Why, and what we learned                                                                                                                                                                               | Proof                                                        |
| ---------- | ---------------------------------------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------ |
| 2026-12-27 | The clean-up deleted old page views and kept every session | It deletes old page views and old sessions together, or neither | The sessions table was added later and the clean-up was never extended. A new table with visitor records needs its clean-up in the same change. The server's own daily job still has to be updated too | `src/core/db/analytics-cleanup-postgres.integration.test.ts` |

## Production dependency findings

**Now:** working · in the release branch, not live

| Date       | From                 | To          | Why, and what we learned                                                                                                                  | Proof             |
| ---------- | -------------------- | ----------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| 2026-12-27 | One moderate finding | No findings | `satori` and `@vercel/og` were listed but never imported; the image pages use the copy inside Next.js. Removing them beat a risky upgrade | `pnpm audit:prod` |
