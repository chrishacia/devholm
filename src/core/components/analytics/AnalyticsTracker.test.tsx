import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { trackPageView } from './AnalyticsTracker';

describe('trackPageView opt-out', () => {
  const fetchMock = vi.fn().mockResolvedValue(new Response('{}'));

  beforeEach(() => {
    sessionStorage.clear();
    fetchMock.mockClear();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    Reflect.deleteProperty(navigator, 'doNotTrack');
    Reflect.deleteProperty(navigator, 'globalPrivacyControl');
  });

  it.each([
    ['doNotTrack', '1'],
    ['doNotTrack', 'yes'],
    ['globalPrivacyControl', true],
  ])('sends and stores nothing when navigator.%s is %s', async (signal, value) => {
    Object.defineProperty(navigator, signal, { value, configurable: true });
    await trackPageView({ pagePath: '/' });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(sessionStorage).toHaveLength(0);
  });

  it.each(['/invite/example-token', '/invite/accepted', '/Invite/example-token', '/invite'])(
    'never sends the invitation path %s',
    async (pagePath) => {
      await trackPageView({ pagePath });
      expect(fetchMock).not.toHaveBeenCalled();
    }
  );

  it.each(['/', '/invited', '/blog/invite'])(
    'still counts %s without a signal',
    async (pagePath) => {
      await trackPageView({ pagePath });
      expect(fetchMock).toHaveBeenCalledOnce();
    }
  );
});
