import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import {
  authFetch,
  copyTextToClipboard,
  extractErrorMessage,
  logoutUser,
} from './auth.ts';

function createStorageMock(initial: Record<string, string> = {}): Storage {
  const store = new Map<string, string>(Object.entries(initial));
  return {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (key: string) => store.get(key) ?? null,
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    removeItem: (key: string) => {
      store.delete(key);
    },
    setItem: (key: string, value: string) => {
      store.set(key, String(value));
    },
  };
}

describe('frontend/src/lib/auth.ts', () => {
  let locationState: { href: string };

  beforeEach(() => {
    locationState = { href: '' };
    Object.defineProperty(globalThis, 'localStorage', {
      value: createStorageMock(),
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, 'window', {
      value: { location: locationState },
      configurable: true,
      writable: true,
    });
  });

  describe('authFetch()', () => {
    it('attaches the access token and returns successful responses', async () => {
      localStorage.setItem('accessToken', 'token-1');

      let capturedAuth = '';
      globalThis.fetch = (async (_url: string | URL | Request, init?: RequestInit) => {
        capturedAuth = new Headers(init?.headers).get('Authorization') ?? '';
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      }) as typeof fetch;

      const res = await authFetch('/links');
      assert.equal(res.status, 200);
      assert.equal(capturedAuth, 'Bearer token-1');
    });

    it('refreshes once across concurrent 401s and retries with the rotated token', async () => {
      localStorage.setItem('accessToken', 'expired-access');
      localStorage.setItem('refreshToken', 'refresh-1');

      let refreshCalls = 0;
      const seenTokens: string[] = [];

      globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
        const target = String(url);
        if (target.endsWith('/auth/refresh')) {
          refreshCalls++;
          await new Promise((r) => setTimeout(r, 10));
          return new Response(
            JSON.stringify({
              accessToken: 'fresh-access',
              refreshToken: 'refresh-2',
            }),
            { status: 200 },
          );
        }

        const auth = new Headers(init?.headers).get('Authorization') ?? '';
        seenTokens.push(auth);
        if (auth === 'Bearer expired-access') {
          return new Response('Unauthorized', { status: 401 });
        }
        return new Response(JSON.stringify([]), { status: 200 });
      }) as typeof fetch;

      const [r1, r2] = await Promise.all([authFetch('/links'), authFetch('/links?page=2')]);

      assert.equal(r1.status, 200);
      assert.equal(r2.status, 200);
      assert.equal(refreshCalls, 1);
      assert.equal(localStorage.getItem('accessToken'), 'fresh-access');
      assert.equal(localStorage.getItem('refreshToken'), 'refresh-2');
      assert.ok(seenTokens.includes('Bearer fresh-access'));
    });

    it('clears storage and redirects to /login when refresh fails', async () => {
      localStorage.setItem('accessToken', 'expired-access');
      localStorage.setItem('refreshToken', 'revoked-refresh');

      globalThis.fetch = (async (url: string | URL | Request) => {
        if (String(url).endsWith('/auth/refresh')) {
          return new Response('Unauthorized', { status: 401 });
        }
        return new Response('Unauthorized', { status: 401 });
      }) as typeof fetch;

      await assert.rejects(() => authFetch('/links'), /Session expired/);
      assert.equal(localStorage.getItem('accessToken'), null);
      assert.equal(localStorage.getItem('refreshToken'), null);
      assert.equal(locationState.href, '/login');
    });
  });

  describe('logoutUser()', () => {
    it('calls /auth/logout, clears tokens, and redirects', async () => {
      localStorage.setItem('accessToken', 'a1');
      localStorage.setItem('refreshToken', 'r1');

      let logoutBody = '';
      globalThis.fetch = (async (_url: string | URL | Request, init?: RequestInit) => {
        logoutBody = String(init?.body ?? '');
        return new Response(JSON.stringify({ message: 'Logged out' }), { status: 200 });
      }) as typeof fetch;

      await logoutUser('/login');

      assert.equal(logoutBody, JSON.stringify({ refreshToken: 'r1' }));
      assert.equal(localStorage.getItem('accessToken'), null);
      assert.equal(localStorage.getItem('refreshToken'), null);
      assert.equal(locationState.href, '/login');
    });
  });

  describe('extractErrorMessage()', () => {
    it('handles NestJS validation arrays, strings, plain text, and HTML proxy errors', async () => {
      const arrayErr = new Response(
        JSON.stringify({ message: ['URL is invalid', 'Other'] }),
        { status: 400 },
      );
      assert.equal(await extractErrorMessage(arrayErr, 'Fallback'), 'URL is invalid');

      const stringErr = new Response(JSON.stringify({ message: 'Invalid credentials' }), {
        status: 401,
      });
      assert.equal(await extractErrorMessage(stringErr, 'Fallback'), 'Invalid credentials');

      const textErr = new Response('Too Many Requests', { status: 429 });
      assert.equal(await extractErrorMessage(textErr, 'Fallback'), 'Too Many Requests');

      const htmlErr = new Response('<html><body>502 Bad Gateway</body></html>', {
        status: 502,
      });
      assert.equal(await extractErrorMessage(htmlErr, 'Request failed'), 'Request failed (HTTP 502)');
    });
  });

  describe('copyTextToClipboard()', () => {
    it('returns true on writeText success and false on rejection', async () => {
      Object.defineProperty(globalThis, 'navigator', {
        value: { clipboard: { writeText: async () => undefined } },
        configurable: true,
      });
      assert.equal(await copyTextToClipboard('https://short.ly/abc'), true);

      Object.defineProperty(globalThis, 'navigator', {
        value: {
          clipboard: {
            writeText: async () => {
              throw new Error('Permission denied');
            },
          },
        },
        configurable: true,
      });
      assert.equal(await copyTextToClipboard('https://short.ly/abc'), false);
    });
  });
});
