import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { POST } from './route';

vi.mock('@/lib/rate-limiter', () => ({
  checkRateLimit: async () => ({ allowed: true }),
  getClientIp: () => 'test',
  rateLimitHeaders: () => ({}),
  RateLimits: { PUBLIC_API: { maxRequests: 1, windowMs: 1 } },
}));

describe('client error log', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shortens private page addresses in every logged field', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const url = 'https://site.test/invite/example-value';
    const response = await POST(
      new NextRequest('https://site.test/api/monitoring/client-errors', {
        method: 'POST',
        body: JSON.stringify({
          message: `Failed at ${url}`,
          source: url,
          stack: `Error\n    at ${url}:1:2`,
          pathname: '/invite/example-value',
          userAgent: url,
          timestamp: url,
        }),
      })
    );

    expect(response.status).toBe(200);
    expect(log).toHaveBeenCalledOnce();
    expect(JSON.stringify(log.mock.calls)).not.toContain('example-value');
    expect(log.mock.calls[0][1]).toMatchObject({ pathname: '/invite/[hidden]' });
  });

  it('refuses unreadable JSON without logging it', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const response = await POST(
      new NextRequest('https://site.test/api/monitoring/client-errors', {
        method: 'POST',
        body: '/invite/example-value',
      })
    );

    expect(response.status).toBe(400);
    expect(log).not.toHaveBeenCalled();
  });
});
