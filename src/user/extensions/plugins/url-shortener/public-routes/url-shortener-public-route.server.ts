import type { PublicRouteExtension } from '@core/types/extensions.server';
import { URL_SHORTENER_PLUGIN_ID } from '@user/extensions/plugins/url-shortener/constants';
import {
  getUrlShortenerLinkByCode,
  recordUrlShortenerClick,
} from '@user/extensions/plugins/url-shortener/services/url-shortener-store';
import type { UrlShortenerMatchState } from '@user/extensions/plugins/url-shortener/types';
import { shortCodeSchema } from '@user/extensions/plugins/url-shortener/validation/schemas';
import {
  resolveConfiguredPrefix,
  validateRoutePrefix,
} from '@user/extensions/plugins/url-shortener/validation/prefix-validation';

function splitPath(pathname: string): string[] {
  return pathname.split('/').filter(Boolean);
}

export const urlShortenerPublicRouteExtension: PublicRouteExtension<UrlShortenerMatchState> = {
  pluginId: URL_SHORTENER_PLUGIN_ID,
  id: 'url-shortener:redirect',
  async match(pathname, _request, context) {
    const prefix = await resolveConfiguredPrefix((key) => context.settings.get(key));
    const safePrefix = validateRoutePrefix(prefix);

    const prefixSegments = splitPath(safePrefix);
    const pathSegments = splitPath(pathname);

    if (pathSegments.length !== prefixSegments.length + 1) {
      return null;
    }

    for (let i = 0; i < prefixSegments.length; i += 1) {
      if (pathSegments[i] !== prefixSegments[i]) {
        return null;
      }
    }

    const code = pathSegments[pathSegments.length - 1];
    if (!code || !shortCodeSchema.safeParse(code).success) {
      return null;
    }

    return {
      code,
      prefix: safePrefix,
    };
  },
  async handle(match, request) {
    const link = await getUrlShortenerLinkByCode(match.code);

    if (!link) {
      return new Response('Short link not found', {
        status: 404,
        headers: {
          'content-type': 'text/plain; charset=utf-8',
        },
      });
    }

    if (!link.isActive) {
      return new Response('Short link is disabled', {
        status: 410,
        headers: {
          'content-type': 'text/plain; charset=utf-8',
        },
      });
    }

    if (link.expiresAt && new Date(link.expiresAt).getTime() <= Date.now()) {
      return new Response('Short link has expired', {
        status: 410,
        headers: {
          'content-type': 'text/plain; charset=utf-8',
        },
      });
    }

    await recordUrlShortenerClick(link.id, request);

    const status = [301, 302, 307, 308].includes(link.redirectStatusCode)
      ? link.redirectStatusCode
      : 302;

    return Response.redirect(link.destinationUrl, status);
  },
};
