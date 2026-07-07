import { describe, expect, it, vi } from 'vitest';

vi.mock('@user/extensions/admin/pages', () => ({
  adminPageExtensions: [],
}));

vi.mock('@user/extensions/seo', () => ({
  metadataExtensions: [],
  robotsExtensions: [],
  sitemapExtensions: [],
  structuredDataExtensions: [],
}));

vi.mock('@/db/plugins', () => ({
  isPluginEnabled: vi.fn().mockResolvedValue(true),
}));

vi.mock('@core/lib/extension-helpers.server', () => ({
  getExtensionHelpers: vi.fn(() => ({})),
}));

vi.mock('@core/lib/admin-page-enablement.server', () => ({
  loadEnabledAdminPageComponent: vi.fn(),
  loadEnabledAdminPageMetadata: vi.fn(),
}));

vi.mock('@user/extensions/api', () => ({
  apiExtensions: [
    {
      path: '/api/url-shortener',
      pluginId: 'url-shortener-plugin',
      handlers: {},
    },
  ],
}));

import { resolveApiExtension } from '@core/lib/extensions.server';

describe('API extension resolution', () => {
  it('resolves plugin namespace routes by prefix', () => {
    const extension = resolveApiExtension(['url-shortener', 'links']);

    expect(extension?.path).toBe('/api/url-shortener');
  });
});
