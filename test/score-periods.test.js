import assert from 'node:assert/strict';
import { test } from 'node:test';
import { liveClock, reactionClock, scoreStatus } from '../src/modules/score/lib/periods.js';

test('a live score names the half from its minute and splits off added time', () => {
  const live = (minute) => liveClock({ status: 'LIVE', minute });
  assert.deepEqual(live('1'), { half: '1ST', time: "1'", added: null });
  assert.deepEqual(live('45+2'), { half: '1ST', time: "45'", added: '+2' });
  assert.deepEqual(live('46'), { half: '2ND', time: "46'", added: null });
  assert.deepEqual(live('90+4'), { half: '2ND', time: "90'", added: '+4' });
  assert.deepEqual(live('91'), { half: 'ET1', time: "91'", added: null });
  assert.deepEqual(live('105+1'), { half: 'ET1', time: "105'", added: '+1' });
  assert.deepEqual(live('106'), { half: 'ET2', time: "106'", added: null });
});

test('a known clock start adds seconds, and added time counts next to the stopped clock', () => {
  const clockStart = '2026-12-02T08:50:34.000Z';
  const clock = (minute, now) => liveClock({ status: 'LIVE', minute, clockStart }, Date.parse(`2026-12-02T${now}Z`));
  assert.deepEqual(clock('46', '09:35:34'), { half: '2ND', time: '45:00', added: null });
  assert.deepEqual(clock('88', '10:17:57'), { half: '2ND', time: '87:23', added: null });
  assert.deepEqual(clock('90+4', '10:23:39'), { half: '2ND', time: '90:00', added: '+3:05' });
  // The page ticks ahead of the last poll.
  assert.deepEqual(clock('90', '10:20:36'), { half: '2ND', time: '90:00', added: '+0:02' });
  assert.deepEqual(clock('45+3', '09:37:44'), { half: '1ST', time: '45:00', added: '+2:10' });
  assert.deepEqual(clock('1', '08:50:43'), { half: '1ST', time: '00:09', added: null });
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

test('the reaction clock names periods the FIFA way', () => {
  const blank = { period: '', clock: '', additionalTime: '' };
  assert.deepEqual(reactionClock({ status: 'Scheduled', minute: null }), blank);
  const live = (minute) => reactionClock({ status: 'LIVE', minute });
  assert.deepEqual(live('67'), { period: 'second half', clock: "67'", additionalTime: '' });
  assert.deepEqual(live('45+2'), { period: 'first half', clock: "45'", additionalTime: '+2' });
  assert.equal(live('95').period, 'extra time first half');
  assert.equal(live('110').period, 'extra time second half');
  assert.deepEqual(live(null), { period: 'live', clock: '', additionalTime: '' });

  const after = {
    HT: 'half-time', FT: 'full-time', AET: 'after extra time', PENS: 'penalties',
    Postponed: 'postponed', Cancelled: 'cancelled', Suspended: 'suspended',
  };
  for (const [status, period] of Object.entries(after)) {
    assert.deepEqual(reactionClock({ status, minute: '90' }), { ...blank, period });
  }
});

test('the reaction clock shows seconds as "mm : ss" when the clock start is known', () => {
  const clockStart = '2026-12-02T08:50:34.000Z';
  const clock = (minute, now) => reactionClock({ status: 'LIVE', minute, clockStart }, Date.parse(`2026-12-02T${now}Z`));
  assert.deepEqual(clock('88', '10:17:57'), { period: 'second half', clock: '87 : 23', additionalTime: '' });
  assert.deepEqual(clock('90+4', '10:23:39'), { period: 'second half', clock: '90 : 00', additionalTime: '+3:05' });
  assert.equal(clock('1', '08:50:43').clock, '00 : 09');
});

test('scoreStatus shows the kickoff, the running period and the final status', () => {
  assert.equal(scoreStatus({ status: 'Scheduled' }, '10 Desember 2026 · 18.30 WIB'), '10 Desember 2026 · 18.30 WIB');
  assert.equal(scoreStatus({ status: 'LIVE', minute: "67'" }, 'x'), "second half · 67'");
  assert.equal(scoreStatus({ status: 'LIVE', minute: '45+2' }, 'x'), "first half · 45' +2");
  const clockStart = '2026-12-10T11:00:00.000Z';
  assert.equal(scoreStatus({ status: 'LIVE', minute: '46', clockStart }, 'x', Date.parse(clockStart) + 47 * 60_000), 'second half · 47 : 00');
  assert.equal(scoreStatus({ status: 'LIVE', minute: null }, 'x'), 'live');
  assert.equal(scoreStatus({ status: 'HT' }, 'x'), 'half-time');
  assert.equal(scoreStatus({ status: 'FT' }, 'x'), 'full-time');
});
