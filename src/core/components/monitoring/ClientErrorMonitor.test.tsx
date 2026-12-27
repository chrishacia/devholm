import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ClientErrorMonitor from './ClientErrorMonitor';

describe('ClientErrorMonitor opt-out', () => {
  const fetchMock = vi.fn().mockResolvedValue(new Response('{}'));
  const report = () => window.dispatchEvent(new ErrorEvent('error', { message: 'example' }));

  beforeEach(() => {
    fetchMock.mockClear();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    Reflect.deleteProperty(navigator, 'doNotTrack');
    Reflect.deleteProperty(navigator, 'globalPrivacyControl');
  });

  it.each([
    ['doNotTrack', '1'],
    ['globalPrivacyControl', true],
  ])('sends no error report when navigator.%s is %s', (signal, value) => {
    Object.defineProperty(navigator, signal, { value, configurable: true });
    render(<ClientErrorMonitor />);
    report();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('still reports errors without a signal', () => {
    render(<ClientErrorMonitor />);
    report();
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('shortens private page addresses in the report', () => {
    window.history.replaceState({}, '', '/invite/example-value');
    try {
      render(<ClientErrorMonitor />);
      report();
      const { body } = fetchMock.mock.calls[0][1];
      expect(JSON.parse(body).pathname).toBe('/invite/[hidden]');
      expect(body).not.toContain('example-value');
    } finally {
      window.history.replaceState({}, '', '/');
    }
  });
});
