import assert from 'node:assert/strict';
import { test } from 'node:test';
import { statusText } from '../src/modules/score/lib/periods.js';

test('a live score names the half from its minute', () => {
  const live = (minute) => statusText({ status: 'LIVE', minute });
  assert.equal(live('1'), "Babak 1 · 1'");
  assert.equal(live('45+2'), "Babak 1 · 45+2'");
  assert.equal(live('46'), "Babak 2 · 46'");
  assert.equal(live('90+4'), "Babak 2 · 90+4'");
  assert.equal(live('105'), "Perpanjangan waktu · 105'");
  assert.equal(live(null), 'Live');
});

test('other statuses use their label', () => {
  assert.equal(statusText({ status: 'HT', minute: 'HT' }), 'Babak pertama selesai');
  assert.equal(statusText({ status: 'FT', minute: null }), 'Pertandingan selesai');
  assert.equal(statusText({ status: 'Baru', minute: null }), 'Baru');
});
