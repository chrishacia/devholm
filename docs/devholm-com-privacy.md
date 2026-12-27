# Publishing the devholm.com privacy notice

The notice is off in standard DevHolm template installs. The devholm.com deployment publishes its own notice through the existing developer-page settings.

1. Set `DEVHOLM_PRIVACY_EFFECTIVE_DATE` on the devholm.com app process to the actual publication date in `YYYY-MM-DD` format, then restart the app. An unset or invalid date leaves the notice off. For containers, pass the setting to the running app.
2. In **Admin → Pages → Dev Pages**, confirm that **Privacy** at `/privacy` is enabled, **Footer Resources** is selected, and the navigation label is **Privacy**. Save any changes. The app seeds these preferences on first registration. Saved preferences in the deployed database take precedence.
3. Open `/privacy` and follow the **Privacy** link from the public footer.

The host-level `devholm-analytics-purge.timer` runs daily at 03:45 UTC and removes detailed page views older than 180 days. Aggregate counts are retained. The app's on-demand helper, `cleanupOldPageViews()`, uses the same cutoff and also deletes old `analytics_sessions` rows.

**Before step 1:** the timer lives on the server, not in this repo, and is only documented to cover page views. Do not set the date until it also deletes old sessions, or the notice's "about 180 days" is not true. The timer must run the same two deletes as the helper:

```sql
BEGIN;
DELETE FROM analytics_page_views WHERE created_at < now() - interval '180 days';
DELETE FROM analytics_sessions WHERE ended_at < now() - interval '180 days';
COMMIT;
```

The first run removes every older session row at once, so take and verify a backup first.

## Umami

The same date turns on the studio Umami tag (`src/user/extensions/analytics/DevholmUmami.tsx`), so tracking and the notice go live together. Pages built ahead of time, such as `/now`, keep the setting the image was built with. The `Dockerfile` does not pass this one in, so today those pages load no Umami tag.

- `public/studio-track.js` comes from chrishacia/studio-deploy `templates/analytics/`. The commit hook reformats it here, so it is the same code but not byte-identical. `public/devholm-analytics.js` holds what is specific to this site: admin pages and invitation links are never sent, and a missing page is sent as `/404`.
- The site's own analytics (`ANALYTICS.md`) keeps running beside it. Both send nothing under Do Not Track or Global Privacy Control.
- The app sets no content security policy. If the web server adds one, allow `https://stats.hacia.net` in `script-src` and `connect-src`.
