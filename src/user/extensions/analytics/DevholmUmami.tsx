import { devholmPrivacyPage } from '../pages/privacy/definition';

/**
 * Studio Umami tracking for devholm.com. It loads only while the site's privacy notice is
 * published (DEVHOLM_PRIVACY_EFFECTIVE_DATE), so template installs never load it.
 * `async` matters: React runs async scripts on the 404 page, which it renders in the browser.
 */
export function DevholmUmami() {
  return devholmPrivacyPage ? <script async src="/devholm-analytics.js" /> : null;
}
