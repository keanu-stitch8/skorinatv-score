import assert from 'node:assert/strict';
import { test } from 'node:test';
import { liveClock } from '../src/modules/score/lib/periods.js';

test('a live score names the half from its minute', () => {
  const live = (minute) => liveClock({ status: 'LIVE', minute });
  assert.deepEqual(live('1'), { half: 'Babak 1', minute: "1'" });
  assert.deepEqual(live('45+2'), { half: 'Babak 1', minute: "45+2'" });
  assert.deepEqual(live('46'), { half: 'Babak 2', minute: "46'" });
  assert.deepEqual(live('90+4'), { half: 'Babak 2', minute: "90+4'" });
  assert.deepEqual(live('105'), { half: 'Perpanjangan waktu', minute: "105'" });
});

test('there is no clock without a minute or outside play', () => {
  assert.equal(liveClock({ status: 'LIVE', minute: null }), null);
  assert.equal(liveClock({ status: 'HT', minute: 'HT' }), null);
  assert.equal(liveClock({ status: 'FT', minute: '90' }), null);
});
