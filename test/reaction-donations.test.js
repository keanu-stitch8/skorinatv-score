import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatDonation, toDonations, toTickerSettings } from '../src/modules/reaction/lib/donations.js';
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

test('ticker settings split and trim text, drop empty items, and honor boolean no_amount', () => {
  assert.deepEqual(toTickerSettings({ data: {
    text1: ' | Scan QR  || Like, share & subscribe! |  ',
    no_amount: true,
    speed: '100',
  } }), { texts: ['Scan QR', 'Like, share & subscribe!'], noAmount: true });
  assert.deepEqual(toTickerSettings({ data: { text1: 'Only text', no_amount: 'true' } }), {
    texts: ['Only text'], noAmount: false,
  });
  assert.deepEqual(toTickerSettings({ data: { text1: ' | ', no_amount: true } }), {
    texts: [], noAmount: true,
  });
});

test('ticker settings default to empty text and visible amounts for malformed input', () => {
  for (const body of [null, {}, { data: null }, { data: [] }, { data: { text1: 42, no_amount: true } }]) {
    assert.deepEqual(toTickerSettings(body), { texts: [], noAmount: false });
  }
});

test('ticker settings keep up to 20 items of up to 200 characters each', () => {
  const longText = 'a'.repeat(205);
  const items = Array.from({ length: 25 }, (_, i) => `Item ${i}`);
  assert.deepEqual(toTickerSettings({ data: { text1: ['', longText, ...items].join('|') } }), {
    texts: [longText.slice(0, 200), ...items.slice(0, 19)], noAmount: false,
  });
});

test('formatDonation trims and uppercases names and groups rupiah with dots', () => {
  assert.equal(formatDonation({ ...donation, donator: ' budi ' }), 'BUDI  Rp10.000');
  assert.equal(formatDonation({ ...donation, donator: ' Ayu\nPutri ', amount: 1234567 }), 'AYU PUTRI  Rp1.234.567');
});

test('formatDonation shows the code and amount for other currencies', () => {
  assert.equal(formatDonation({ ...donation, currency: 'USD', amount: 12.5 }), 'BUDI  USD 12.5');
});

test('formatDonation shows only the formatted name when noAmount is true', () => {
  assert.equal(formatDonation({ ...donation, donator: '  Ayu\nPutri  ' }, { noAmount: true }), 'AYU PUTRI');
});

test('the donation source skips Saweria when there is no stream key', async () => {
  let calls = 0;
  const read = createDonationsSource({ key: '', fetch: () => { calls += 1; } });
  assert.deepEqual(await read(), { configured: false, donations: [], texts: [], noAmount: false });
  assert.equal(calls, 0);
});

test('the donation source coalesces requests and caches failures and successes for 30 seconds', async () => {
  const key = 'mock-stream-key & test';
  let time = 0;
  const calls = [];
  let finish;
  const gate = new Promise((resolve) => { finish = resolve; });
  let donationsResult = () => Response.json({ data: [donation, { ...donation, donator: key }] });
  let settingsResult = () => Response.json({ data: { text1: `Scan QR | Echo ${key} here`, no_amount: true } });
  const read = createDonationsSource({
    key,
    now: () => time,
    async fetch(url, options) {
      calls.push(url.origin + url.pathname);
      assert.equal(url.searchParams.get('stream_key'), key);
      assert.equal(options.cache, 'no-store');
      assert.equal(options.redirect, 'error');
      assert.ok(options.signal instanceof AbortSignal);
      await gate;
      return url.pathname === '/widgets/recent' ? donationsResult() : settingsResult();
    },
  });
  const good = { configured: true, donations: [donation], texts: ['Scan QR'], noAmount: true };

  const first = read();
  const concurrent = read();
  assert.deepEqual(calls.slice().sort(), [
    'https://backend.saweria.co/template/running_text',
    'https://backend.saweria.co/widgets/recent',
  ]);
  finish();
  assert.deepEqual(await Promise.all([first, concurrent]), [good, good]);
  time = 29_999;
  assert.deepEqual(await read(), good);
  assert.equal(calls.length, 2);

  time = 30_000;
  donationsResult = settingsResult = () => new Response(null, { status: 503 });
  assert.deepEqual(await read(), good);
  time = 59_999;
  assert.deepEqual(await read(), good);
  assert.equal(calls.length, 4);

  time = 60_000;
  donationsResult = settingsResult = () => Response.json({ data: null });
  assert.deepEqual(await read(), good);
  assert.equal(calls.length, 6);

  time = 90_000;
  donationsResult = () => Response.json({ data: [] });
  settingsResult = () => Response.json({ data: { text1: '', no_amount: false } });
  assert.deepEqual(await read(), { configured: true, donations: [], texts: [], noAmount: false });
  assert.equal(calls.length, 8);
});

test('the donation source updates each successful feed when the other endpoint fails', async () => {
  let time = 0;
  const newer = { ...donation, id: 'd2', donator: 'Ayu' };
  const read = createDonationsSource({
    key: 'mock-stream-key',
    now: () => time,
    async fetch(url) {
      if (url.pathname === '/widgets/recent') {
        if (time === 60_000) throw new Error(`Fetch failed for ${url}`);
        return Response.json({ data: time === 0 ? [donation] : [newer, donation] });
      }
      assert.equal(url.pathname, '/template/running_text');
      if (time === 30_000) return new Response(null, { status: 503 });
      return Response.json({ data: time === 0
        ? { text1: 'Scan QR', no_amount: true }
        : { text1: 'Like, share & subscribe!', no_amount: false } });
    },
  });

  assert.deepEqual(await read(), {
    configured: true, donations: [donation], texts: ['Scan QR'], noAmount: true,
  });
  time = 30_000;
  assert.deepEqual(await read(), {
    configured: true, donations: [newer, donation], texts: ['Scan QR'], noAmount: true,
  });
  time = 60_000;
  assert.deepEqual(await read(), {
    configured: true, donations: [newer, donation], texts: ['Like, share & subscribe!'], noAmount: false,
  });
});
