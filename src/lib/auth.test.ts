import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import {
  authFetch,
  copyTextToClipboard,
  extractErrorMessage,
  getCurrentUser,
  logoutUser,
} from './auth.ts';

describe('frontend/src/lib/auth.ts (HttpOnly cookie mode)', () => {
  let locationState: { href: string };

  beforeEach(() => {
    locationState = { href: '' };
    Object.defineProperty(globalThis, 'window', {
      value: { location: locationState },
      configurable: true,
      writable: true,
    });
  });

  describe('authFetch()', () => {
    it('sends requests with credentials: include and never sets Bearer from localStorage', async () => {
      let capturedCredentials: RequestCredentials | undefined;
      let hasAuthHeader = false;

      globalThis.fetch = (async (_url: string | URL | Request, init?: RequestInit) => {
        capturedCredentials = init?.credentials;
        hasAuthHeader = new Headers(init?.headers).has('Authorization');
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      }) as typeof fetch;

      const res = await authFetch('/links');
      assert.equal(res.status, 200);
      assert.equal(capturedCredentials, 'include');
      assert.equal(hasAuthHeader, false);
    });

    it('refreshes once via HttpOnly cookie across concurrent 401s and retries requests', async () => {
      let refreshCalls = 0;
      let refreshed = false;
      let refreshCredentials: RequestCredentials | undefined;

      globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
        const target = String(url);
        if (target.endsWith('/auth/refresh')) {
          refreshCalls++;
          refreshCredentials = init?.credentials;
          await new Promise((r) => setTimeout(r, 10));
          refreshed = true;
          return new Response(JSON.stringify({ expiresIn: '15m' }), { status: 200 });
        }

        if (!refreshed) {
          return new Response('Unauthorized', { status: 401 });
        }
        return new Response(JSON.stringify([]), { status: 200 });
      }) as typeof fetch;

      const [r1, r2] = await Promise.all([authFetch('/links'), authFetch('/links?page=2')]);

      assert.equal(r1.status, 200);
      assert.equal(r2.status, 200);
      assert.equal(refreshCalls, 1);
      assert.equal(refreshCredentials, 'include');
    });

    it('redirects to /login when cookie refresh fails', async () => {
      globalThis.fetch = (async () => {
        return new Response('Unauthorized', { status: 401 });
      }) as typeof fetch;

      await assert.rejects(() => authFetch('/links'), /Session expired/);
      assert.equal(locationState.href, '/login');
    });
  });

  describe('getCurrentUser()', () => {
    it('returns the user after silent refresh when /auth/me initially 401s', async () => {
      let refreshed = false;
      globalThis.fetch = (async (url: string | URL | Request) => {
        if (String(url).endsWith('/auth/refresh')) {
          refreshed = true;
          return new Response(JSON.stringify({ expiresIn: '15m' }), { status: 200 });
        }
        if (!refreshed) {
          return new Response('Unauthorized', { status: 401 });
        }
        return new Response(JSON.stringify({ id: 'u1', email: 'a@b.com', role: 'USER' }), {
          status: 200,
        });
      }) as typeof fetch;

      const user = await getCurrentUser();
      assert.deepEqual(user, { id: 'u1', email: 'a@b.com', role: 'USER' });
    });

    it('returns null without redirecting when unauthenticated', async () => {
      globalThis.fetch = (async () => new Response('Unauthorized', { status: 401 })) as typeof fetch;

      const user = await getCurrentUser();
      assert.equal(user, null);
      assert.equal(locationState.href, '');
    });
  });

  describe('logoutUser()', () => {
    it('calls /auth/logout with credentials: include and redirects', async () => {
      let capturedCredentials: RequestCredentials | undefined;
      let calledUrl = '';
      globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
        calledUrl = String(url);
        capturedCredentials = init?.credentials;
        return new Response(JSON.stringify({ message: 'Logged out' }), { status: 200 });
      }) as typeof fetch;

      await logoutUser('/login');

      assert.ok(calledUrl.endsWith('/auth/logout'));
      assert.equal(capturedCredentials, 'include');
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
      assert.equal(
        await extractErrorMessage(htmlErr, 'Request failed'),
        'Request failed (HTTP 502)',
      );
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
