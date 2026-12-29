# DevHolm history

What was broken or missing, and how it got better. Newest first; one heading per feature or problem.

## Share image

**Now:** working · in the release branch, not live

| Date       | From                                                                                                     | To                                                                       | Why, and what we learned                                                                                                   | Proof                               |
| ---------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| 2026-12-29 | Share previews on X, and on every page but the home page, asked for `/og-image.png`, which never existed | Every page uses the generated `/opengraph-image` card and names the site | A default path has to be a file the app serves. The home page hid it, because Next.js adds the right image there by itself | `src/core/lib/seo/metadata.test.ts` |

## Analytics records and the 180-day clean-up

**Now:** being built · in the release branch, not live

| Date       | From                                                       | To                                                              | Why, and what we learned                                                                                                                       | Proof                                                        |
| ---------- | ---------------------------------------------------------- | --------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| 2026-12-27 | The clean-up deleted old page views and kept every session | It deletes old page views and old sessions together, or neither | The sessions table was added later and the clean-up was never extended. A new table with visitor records needs its clean-up in the same change | `src/core/db/analytics-cleanup-postgres.integration.test.ts` |

## Production dependency findings

**Now:** working · in the release branch, not live

| Date       | From                 | To          | Why, and what we learned                                                                                                                  | Proof             |
| ---------- | -------------------- | ----------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| 2026-12-27 | One moderate finding | No findings | `satori` and `@vercel/og` were listed but never imported; the image pages use the copy inside Next.js. Removing them beat a risky upgrade | `pnpm audit:prod` |
