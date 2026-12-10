import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatDonation, toDonations } from '../src/modules/reaction/lib/donations.js';
import { createDonationsSource } from '../src/modules/reaction/queries/donations-query.js';

const donation = { id: 'd1', donator: 'Budi', amount: 10000, currency: 'IDR' };

test('donations keep only public fields, trim names, and preserve newest-first order', () => {
  const older = { id: 'd2', donator: 'Ayu', amount: 12.5, currency: 'USD' };
  assert.deepEqual(toDonations({ data: [
    { ...donation, donator: '  Budi  ', is_user: false, message: 'hello' },
    older,
  ] }), [donation, older]);
});

test('donations drop malformed rows and handle invalid envelopes', () => {
  assert.deepEqual(toDonations({ data: [
    null,
    { ...donation, id: ' ' },
    { ...donation, id: 2 },
    { ...donation, donator: ' ' },
    { ...donation, donator: null },
    { ...donation, currency: ' ' },
    { ...donation, currency: 42 },
    { ...donation, amount: '10000' },
    { ...donation, amount: Infinity },
    { ...donation, amount: 0 },
    { ...donation, amount: -1 },
    donation,
  ] }), [donation]);
  assert.deepEqual(toDonations({ data: {} }), []);
  assert.deepEqual(toDonations(null), []);
});

test('donations are capped at the first 20 valid rows', () => {
  const data = Array.from({ length: 25 }, (_, i) => ({ ...donation, id: `d${i}` }));
  assert.deepEqual(toDonations({ data: [null, ...data] }), data.slice(0, 20));
});

test('formatDonation trims and uppercases names and groups rupiah with dots', () => {
  assert.equal(formatDonation({ ...donation, donator: ' budi ' }), 'BUDI  Rp10.000');
  assert.equal(formatDonation({ ...donation, donator: ' Ayu\nPutri ', amount: 1234567 }), 'AYU PUTRI  Rp1.234.567');
});

test('formatDonation shows the code and amount for other currencies', () => {
  assert.equal(formatDonation({ ...donation, currency: 'USD', amount: 12.5 }), 'BUDI  USD 12.5');
});

test('the donation source skips Saweria when there is no stream key', async () => {
  let calls = 0;
  const read = createDonationsSource({ key: '', fetch: () => { calls += 1; } });
  assert.deepEqual(await read(), { configured: false, donations: [] });
  assert.equal(calls, 0);
});

test('the donation source coalesces requests and caches failures and successes for 30 seconds', async () => {
  const key = 'mock-stream-key & test';
  let time = 0;
  let calls = 0;
  let finish;
  let fetchResult = new Promise((resolve) => { finish = resolve; });
  const read = createDonationsSource({
    key,
    now: () => time,
    fetch(url, options) {
      calls += 1;
      assert.equal(url.origin + url.pathname, 'https://backend.saweria.co/widgets/recent');
      assert.equal(url.searchParams.get('stream_key'), key);
      assert.equal(options.cache, 'no-store');
      assert.equal(options.redirect, 'error');
      assert.ok(options.signal instanceof AbortSignal);
      return fetchResult;
    },
  });
  const good = { configured: true, donations: [donation] };

  const first = read();
  const concurrent = read();
  assert.equal(calls, 1);
  finish(Response.json({ data: [donation, { ...donation, donator: key }] }));
  assert.deepEqual(await Promise.all([first, concurrent]), [good, good]);
  time = 29_999;
  assert.deepEqual(await read(), good);
  assert.equal(calls, 1);

  time = 30_000;
  fetchResult = Promise.resolve(new Response(null, { status: 503 }));
  assert.deepEqual(await read(), good);
  time = 59_999;
  assert.deepEqual(await read(), good);
  assert.equal(calls, 2);

  time = 60_000;
  fetchResult = Promise.resolve(Response.json({ data: null }));
  assert.deepEqual(await read(), good);
  assert.equal(calls, 3);

  time = 90_000;
  fetchResult = Promise.resolve(Response.json({ data: [] }));
  assert.deepEqual(await read(), { configured: true, donations: [] });
  assert.equal(calls, 4);
});
