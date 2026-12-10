import assert from 'node:assert/strict';
import { test } from 'node:test';
import { requestOrigin } from '../src/modules/auth/operator-auth.js';

const request = (url, headers) => new Request(url, { headers });

test('the origin comes from the Host header the client used, not the rewritten request URL', () => {
  assert.equal(requestOrigin(request('http://localhost:3030/api/reaction', { host: '127.0.0.1:3030' })), 'http://127.0.0.1:3030');
  assert.equal(
    requestOrigin(request('http://localhost/api/reaction', { host: 'skorina-tv.vercel.app', 'x-forwarded-proto': 'https' })),
    'https://skorina-tv.vercel.app',
  );
});
