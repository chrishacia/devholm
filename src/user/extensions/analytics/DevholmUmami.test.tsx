import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const source = readFileSync('public/devholm-analytics.js', 'utf8');

/** Runs the site's script on a made-up page and reports what it loads. */
function run(href: string, navigator: object = {}) {
  const loaded: string[] = [];
  const window: Record<string, unknown> = {
    location: new URL(href),
    navigator,
    studioTrackFilter: (_type: string, payload: object) => payload,
  };
  const document = {
    documentElement: { setAttribute: () => {}, removeAttribute: () => {} },
    querySelector: () => null,
    addEventListener: () => {},
    createElement: () => ({ setAttribute: () => {} }),
    head: { appendChild: (script: { src: string }) => loaded.push(script.src) },
  };
  new Function('window', 'document', source)(window, document);
  const filter = window.devholmTrackFilter as (type: string, payload: object) => unknown;
  return { loaded, window, filter };
}

describe('devholm.com Umami tracking', () => {
  beforeEach(() => {
    vi.resetModules();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each([
    ['', ''],
    ['2026-12-27', '<script async="" src="/devholm-analytics.js"></script>'],
  ])('with the privacy date "%s" the page has: %s', async (date, html) => {
    vi.stubEnv('DEVHOLM_PRIVACY_EFFECTIVE_DATE', date);
    const { DevholmUmami } = await import('./DevholmUmami');
    expect(renderToStaticMarkup(<DevholmUmami />)).toBe(html);
  });

  it('loads the studio script before the tag, and neither when the visitor opts out', () => {
    const both = ['/studio-track.js', 'https://stats.hacia.net/script.js'];
    expect(run('https://devholm.com/').loaded).toEqual(both);
    expect(run('https://devholm.com/', { doNotTrack: '1' }).loaded).toEqual([]);
    expect(run('https://devholm.com/', { globalPrivacyControl: true }).loaded).toEqual([]);
    expect(run('https://someone-else.example/').loaded).toEqual([]);
  });

  it('never sends admin pages, invitation links, or anything without the studio filter', () => {
    const payload = { url: 'https://devholm.com/blog' };
    expect(run('https://devholm.com/blog').filter('event', payload)).toEqual(payload);
    expect(run('https://devholm.com/admin/posts').filter('event', payload)).toBeNull();
    expect(run('https://devholm.com/invite/abc').filter('event', payload)).toBeNull();
    const from = { ...payload, referrer: 'https://devholm.com/invite/abc' };
    expect(run('https://devholm.com/blog').filter('event', from)).toEqual({
      ...payload,
      referrer: '',
    });
    const broken = run('https://devholm.com/blog');
    delete broken.window.studioTrackFilter;
    expect(broken.filter('event', payload)).toBeNull();
  });
});
