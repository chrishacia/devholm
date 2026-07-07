import { describe, expect, it, vi, beforeEach } from 'vitest';
import type { NextRequest } from 'next/server';
import type { ExtensionHelpers } from '@core/types/extensions.server';
import { urlShortenerPublicRouteExtension } from '@user/extensions/plugins/url-shortener/public-routes/url-shortener-public-route.server';
import { getUrlShortenerLinkByCode, recordUrlShortenerClick } from '@user/extensions/plugins/url-shortener/services/url-shortener-store';

vi.mock('@user/extensions/plugins/url-shortener/services/url-shortener-store', () => ({
  getUrlShortenerLinkByCode: vi.fn(),
  recordUrlShortenerClick: vi.fn(),
}));

function mockRequest(pathname: string, headers: Record<string, string> = {}): NextRequest {
  return {
    method: 'GET',
    nextUrl: { pathname },
    headers: {
      get: (key: string) => headers[key.toLowerCase()] ?? null,
      has: (key: string) => Object.prototype.hasOwnProperty.call(headers, key.toLowerCase()),
    },
  } as unknown as NextRequest;
}

function mockHelpers(): ExtensionHelpers {
  return {
    auth: (async () => null) as ExtensionHelpers['auth'],
    getDb: (() => {
      throw new Error('not used');
    }) as ExtensionHelpers['getDb'],
    verifyAdmin: (async () => null) as ExtensionHelpers['verifyAdmin'],
  };
}

describe('url shortener public route handler', () => {
  beforeEach(() => {
    vi.mocked(getUrlShortenerLinkByCode).mockReset();
    vi.mocked(recordUrlShortenerClick).mockReset();
  });

  it('redirects to an active link and records a privacy-safe click', async () => {
    vi.mocked(getUrlShortenerLinkByCode).mockResolvedValue({
      id: 'link-1',
      code: 'abc123',
      destinationUrl: 'https://example.com/landing',
      title: 'Example',
      isActive: true,
      expiresAt: null,
      redirectStatusCode: 307,
      cachedClickCount: 0,
      createdAt: new Date('2026-07-07T00:00:00Z').toISOString(),
      updatedAt: new Date('2026-07-07T00:00:00Z').toISOString(),
      deletedAt: null,
    });

    const response = await urlShortenerPublicRouteExtension.handle(
      { code: 'abc123', prefix: '/s' },
      mockRequest('/s/abc123', { 'user-agent': 'Mozilla/5.0', referer: 'https://google.com/' }),
      mockHelpers()
    );

    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toContain('https://example.com/landing');
    expect(vi.mocked(recordUrlShortenerClick)).toHaveBeenCalledTimes(1);
  });

  it('returns 404 for missing links', async () => {
    vi.mocked(getUrlShortenerLinkByCode).mockResolvedValue(null);

    const response = await urlShortenerPublicRouteExtension.handle(
      { code: 'missing', prefix: '/s' },
      mockRequest('/s/missing'),
      mockHelpers()
    );

    expect(response.status).toBe(404);
    expect(vi.mocked(recordUrlShortenerClick)).not.toHaveBeenCalled();
  });

  it('returns 410 for disabled links', async () => {
    vi.mocked(getUrlShortenerLinkByCode).mockResolvedValue({
      id: 'link-2',
      code: 'disabled',
      destinationUrl: 'https://example.com/disabled',
      title: null,
      isActive: false,
      expiresAt: null,
      redirectStatusCode: 302,
      cachedClickCount: 1,
      createdAt: new Date('2026-07-07T00:00:00Z').toISOString(),
      updatedAt: new Date('2026-07-07T00:00:00Z').toISOString(),
      deletedAt: null,
    });

    const response = await urlShortenerPublicRouteExtension.handle(
      { code: 'disabled', prefix: '/s' },
      mockRequest('/s/disabled'),
      mockHelpers()
    );

    expect(response.status).toBe(410);
    expect(vi.mocked(recordUrlShortenerClick)).not.toHaveBeenCalled();
  });

  it('returns 410 for expired links', async () => {
    vi.mocked(getUrlShortenerLinkByCode).mockResolvedValue({
      id: 'link-3',
      code: 'expired',
      destinationUrl: 'https://example.com/expired',
      title: null,
      isActive: true,
      expiresAt: new Date('2020-01-01T00:00:00Z').toISOString(),
      redirectStatusCode: 302,
      cachedClickCount: 1,
      createdAt: new Date('2026-07-07T00:00:00Z').toISOString(),
      updatedAt: new Date('2026-07-07T00:00:00Z').toISOString(),
      deletedAt: null,
    });

    const response = await urlShortenerPublicRouteExtension.handle(
      { code: 'expired', prefix: '/s' },
      mockRequest('/s/expired'),
      mockHelpers()
    );

    expect(response.status).toBe(410);
    expect(vi.mocked(recordUrlShortenerClick)).not.toHaveBeenCalled();
  });
});
