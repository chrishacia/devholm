import { describe, expect, it } from 'vitest';
import { hidePrivatePaths } from './private-paths';

describe('hidePrivatePaths', () => {
  it.each([
    ['/invite/example', '/invite/[hidden]'],
    ['/INVITE/example/', '/INVITE/[hidden]/'],
    ['https://site.test/invite/example?a=1', 'https://site.test/invite/[hidden]?a=1'],
    [
      'at f (https://site.test/invite/example:12:3)',
      'at f (https://site.test/invite/[hidden]:12:3)',
    ],
    ['GET /api/auth/invitations/example failed', 'GET /api/auth/invitations/[hidden] failed'],
    ['/signin?next=%2Finvite%2Fexample', '/signin?next=%2Finvite%2F[hidden]'],
    ['%252Finvite%252Fexample', '%252Finvite%252F[hidden]'],
    ['{\\"p\\":\\"\\/invite\\/example\\"}', '{\\"p\\":\\"\\/invite\\/[hidden]\\"}'],
    ['invite/example', 'invite/[hidden]'],
    ['/invite/./example', '/invite/./[hidden]'],
    ['/invite//example', '/invite//[hidden]'],
    ['/invite/one and /invite/two', '/invite/[hidden] and /invite/[hidden]'],
  ])('shortens %s', (text, expected) => {
    expect(hidePrivatePaths(text)).toBe(expected);
  });

  it.each([
    '/invite',
    '/blog/invite-your-friends',
    '/inviting/example',
    '/re-invite/example',
    'Unknown error',
  ])('leaves %s alone', (text) => {
    expect(hidePrivatePaths(text)).toBe(text);
  });
});
