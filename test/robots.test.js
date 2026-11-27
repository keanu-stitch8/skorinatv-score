import assert from 'node:assert/strict';
import { test } from 'node:test';
import robots from '../src/app/robots.js';
import nextConfig from '../next.config.mjs';

test('robots.txt keeps every crawler out', () => {
  assert.deepEqual(robots().rules, { userAgent: '*', disallow: '/' });
});

test('every response asks search engines not to index it', async () => {
  const rules = await nextConfig.headers();
  assert.deepEqual(rules, [
    { source: '/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive' }] },
  ]);
});
