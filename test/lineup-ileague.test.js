import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { groupByPosition } from '../src/modules/lineup/lib/positions.js';
import { parseIleagueLineup } from '../src/modules/lineup/mappers/ileague-lineup.js';
import { toVmixLineupRow } from '../src/modules/lineup/mappers/vmix-lineup.js';

const ft = readFileSync('test/fixtures/ileague-persib-pss-ft.html', 'utf8');
const live = readFileSync('test/fixtures/ileague-persib-pss-live.html', 'utf8');
const pre = readFileSync('test/fixtures/ileague-arema-persib-pre.html', 'utf8');

test('reads the ileague.id line-ups by position, home on the left', () => {
  const lineup = parseIleagueLineup(ft);
  assert.equal(lineup.home.starters.length, 11);
  assert.equal(lineup.away.starters.length, 11);
  assert.deepEqual(lineup.home.starters[0], { number: '14', name: 'TEJA PAKU ALAM', position: 'Guard' });
  assert.deepEqual(lineup.away.starters[0], { number: '31', name: 'SAFA’AT ARIF ALAN ROMADHONA', position: 'Guard' });
  // Goals, substitution minutes and the captain badge are not part of the name.
  assert.deepEqual(lineup.home.starters.find((player) => player.number === '18'), { number: '18', name: 'ADAM ALIS SETYANO', position: 'Forward' });
  assert.deepEqual(lineup.away.starters.find((player) => player.number === '55'), { number: '55', name: 'CHRISTOPHE NDUWARUGIRA', position: 'Defender' });
  assert.deepEqual(lineup.away.starters.find((player) => player.number === '4'), { number: '4', name: 'CLEBERSON MARTINS DE SOUZA', position: 'Defender' });
  const labels = (players) => groupByPosition(players).map((group) => [group.label, group.players.length]);
  assert.deepEqual(labels(lineup.home.starters), [['Kiper', 1], ['Bek', 5], ['Gelandang', 2], ['Penyerang', 3]]);
  assert.deepEqual(labels(lineup.away.starters), [['Kiper', 1], ['Bek', 4], ['Gelandang', 3], ['Penyerang', 3]]);
  assert.deepEqual(lineup.home.substitutes[0], { number: '11', name: 'DEDI KUSNANDAR', position: 'Substitute' });
  assert.ok(lineup.home.substitutes.length >= 7);
  assert.ok(lineup.away.substitutes.length >= 7);
  assert.ok(lineup.home.substitutes.every((player) => player.name && /^\d+$/.test(player.number)));
  assert.ok(lineup.away.substitutes.every((player) => player.name && /^\d+$/.test(player.number)));
  // The site writes "-" for an unknown coach.
  assert.deepEqual([lineup.home.coach, lineup.away.coach], ['IGOR TOLIC', null]);
});

test('reads the line-ups while the match is live too', () => {
  const lineup = parseIleagueLineup(live);
  assert.equal(lineup.home.starters.length, 11);
  assert.equal(lineup.away.starters.length, 11);
});

test('a line-up that is not out yet is null', () => {
  assert.equal(parseIleagueLineup(pre), null);
  assert.equal(parseIleagueLineup(''), null);
});

test('ileague.id line-ups fill the same vMix columns', () => {
  const row = toVmixLineupRow({ match: { homeName: 'Persib', awayName: 'PSS' }, lineup: parseIleagueLineup(ft) }, 'http://x');
  assert.equal(row['home-1-name.Text'], 'TEJA PAKU ALAM');
  assert.equal(row['home-1-position.Text'], 'Kiper');
  assert.equal(row['away-1-number.Text'], '31');
  assert.equal(row['home-sub-1-name.Text'], 'DEDI KUSNANDAR');
  assert.equal(row['home-coach.Text'], 'IGOR TOLIC');
  assert.equal(row['away-coach.Text'], '');
});
