import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { validateProductionApiUrl } from './env-guard.ts';

describe('frontend/src/lib/env-guard.ts production build validation', () => {
  it('accepts valid HTTPS production API origins', () => {
    assert.equal(
      validateProductionApiUrl('https://go.ritikkumar.dev/api/v1'),
      'https://go.ritikkumar.dev/api/v1',
    );
  });

  it('rejects missing, HTTP, localhost, and invalid URLs', () => {
    assert.throws(() => validateProductionApiUrl(undefined), /required/);
    assert.throws(() => validateProductionApiUrl(''), /required/);
    assert.throws(() => validateProductionApiUrl('not-a-url'), /not a valid URL/);
    assert.throws(
      () => validateProductionApiUrl('http://go.ritikkumar.dev/api/v1'),
      /https:\/\//,
    );
    assert.throws(
      () => validateProductionApiUrl('https://localhost:3000/api/v1'),
      /localhost/,
    );
    assert.throws(
      () => validateProductionApiUrl('https://127.0.0.1:3000/api/v1'),
      /localhost/,
    );
  });
});
