import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { groupByPosition } from '../src/modules/lineup/lib/positions.js';
import { parseAseanLineup } from '../src/modules/lineup/mappers/asean-lineup.js';
import { toVmixLineupRow } from '../src/modules/lineup/mappers/vmix-lineup.js';

const full = readFileSync('test/fixtures/asean-lineups-lion-city-persib.html', 'utf8');
const pending = readFileSync('test/fixtures/asean-lineups-persib-jdt-pre.html', 'utf8');

test('reads the aseanutdfc.com line-ups by position, home on the left', () => {
  const lineup = parseAseanLineup(full, { home: 'Aleksandar Ranković', away: 'Bojan Hodak' });
  assert.equal(lineup.home.starters.length, 11);
  assert.equal(lineup.away.starters.length, 11);
  assert.deepEqual(lineup.home.starters[0], { number: '1', name: 'Victor Aznar', position: 'Guard' });
  assert.deepEqual(lineup.away.starters[0], { number: '81', name: 'F. Maulana', position: 'Guard' });
  assert.deepEqual(lineup.away.starters.find((player) => player.name === 'Júlio César'), { number: '4', name: 'Júlio César', position: 'Defender' });
  const sizes = (players) => groupByPosition(players).map((group) => [group.label, group.players.length]);
  assert.deepEqual(sizes(lineup.home.starters).map(([label]) => label), ['Kiper', 'Bek', 'Gelandang', 'Penyerang']);
  assert.ok(lineup.home.substitutes.length > 0);
  assert.deepEqual(lineup.home.substitutes[0], { number: '30', name: 'B. Adekanye', position: 'Substitute' });
  // The bench has no positions on the site, so it is one group without a label.
  assert.deepEqual(groupByPosition(lineup.home.substitutes).map((group) => group.label), ['']);
  assert.deepEqual([lineup.home.coach, lineup.away.coach], ['Aleksandar Ranković', 'Bojan Hodak']);
});

test('a line-up that is not out yet is null', () => {
  assert.equal(parseAseanLineup(pending), null);
  assert.equal(parseAseanLineup(''), null);
});

test('ASEAN line-ups fill the same vMix columns, with no coach when none is known', () => {
  const row = toVmixLineupRow({ match: { homeName: 'Lion City', awayName: 'Persib' }, lineup: parseAseanLineup(full) }, 'http://x');
  assert.equal(row['home-1-name.Text'], 'Victor Aznar');
  assert.equal(row['home-1-position.Text'], 'Kiper');
  assert.equal(row['away-1-number.Text'], '81');
  assert.equal(row['home-sub-1-name.Text'], 'B. Adekanye');
  assert.equal(row['home-sub-1-position.Text'], '');
  assert.equal(row['home-coach.Text'], '');
});
