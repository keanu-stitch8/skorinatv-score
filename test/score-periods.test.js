import assert from 'node:assert/strict';
import { test } from 'node:test';
import { liveClock } from '../src/modules/score/lib/periods.js';

test('a live score names the half from its minute and splits off added time', () => {
  const live = (minute) => liveClock({ status: 'LIVE', minute });
  assert.deepEqual(live('1'), { half: 'Babak 1', time: "1'", added: null });
  assert.deepEqual(live('45+2'), { half: 'Babak 1', time: "45'", added: '+2' });
  assert.deepEqual(live('46'), { half: 'Babak 2', time: "46'", added: null });
  assert.deepEqual(live('90+4'), { half: 'Babak 2', time: "90'", added: '+4' });
  assert.deepEqual(live('91'), { half: 'Perpanjangan waktu 1', time: "91'", added: null });
  assert.deepEqual(live('105+1'), { half: 'Perpanjangan waktu 1', time: "105'", added: '+1' });
  assert.deepEqual(live('106'), { half: 'Perpanjangan waktu 2', time: "106'", added: null });
});

test('a known clock start adds seconds, and added time counts next to the stopped clock', () => {
  const clockStart = '2026-12-02T08:50:34.000Z';
  const clock = (minute, now) => liveClock({ status: 'LIVE', minute, clockStart }, Date.parse(`2026-12-02T${now}Z`));
  assert.deepEqual(clock('46', '09:35:34'), { half: 'Babak 2', time: '45:00', added: null });
  assert.deepEqual(clock('88', '10:17:57'), { half: 'Babak 2', time: '87:23', added: null });
  assert.deepEqual(clock('90+4', '10:23:39'), { half: 'Babak 2', time: '90:00', added: '+3:05' });
  // The page ticks ahead of the last poll.
  assert.deepEqual(clock('90', '10:20:36'), { half: 'Babak 2', time: '90:00', added: '+0:02' });
  assert.deepEqual(clock('45+3', '09:37:44'), { half: 'Babak 1', time: '45:00', added: '+2:10' });
  assert.deepEqual(clock('1', '08:50:43'), { half: 'Babak 1', time: '00:09', added: null });
  // A browser clock behind the server never shows a negative time.
  assert.equal(clock('1', '08:50:30').time, '00:00');
  // Before the page has ticked there is only the minute.
  assert.equal(liveClock({ status: 'LIVE', minute: '88', clockStart }).time, "88'");
});

test('there is no clock without a minute or outside play', () => {
  assert.equal(liveClock({ status: 'LIVE', minute: null }), null);
  assert.equal(liveClock({ status: 'HT', minute: 'HT' }), null);
  assert.equal(liveClock({ status: 'FT', minute: '90' }), null);
});
