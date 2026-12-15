import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { groupByPosition } from '../src/modules/lineup/lib/positions.js';
import { mapMilklifeLineup } from '../src/modules/lineup/mappers/milklife-lineup.js';
import { toVmixLineupRow } from '../src/modules/lineup/mappers/vmix-lineup.js';

// Indonesia (team1, home) vs Bhutan, 2 Dec 2026. The fixture keeps only the fields the mapper reads.
const rows = JSON.parse(readFileSync('test/fixtures/milklife-lineup-indonesia-bhutan.json', 'utf8'));
const match = JSON.parse(readFileSync('test/fixtures/milklife-match-indonesia-bhutan.json', 'utf8')).data;

test('reads the MilkLife line-ups by position, team1 on the left', () => {
  const lineup = mapMilklifeLineup(rows, match);
  assert.equal(lineup.home.starters.length, 11);
  assert.equal(lineup.away.starters.length, 11);
  assert.equal(lineup.home.substitutes.length, 12);
  assert.equal(lineup.away.substitutes.length, 10);
  // Names are title-cased whether they were typed in capitals or not.
  assert.deepEqual(lineup.home.starters[0], { number: '1', name: 'Iris Joska De Rouw', position: 'Guard' });
  assert.deepEqual(lineup.away.starters[0], { number: '1', name: 'Sangita Monger', position: 'Guard' });
  const labels = (players) => groupByPosition(players).map((group) => [group.label, group.players.length]);
  assert.deepEqual(labels(lineup.home.starters), [['Kiper', 1], ['Bek', 3], ['Gelandang', 5], ['Penyerang', 2]]);
  assert.deepEqual(labels(lineup.away.starters), [['Kiper', 1], ['Bek', 3], ['Gelandang', 4], ['Penyerang', 3]]);
  // Within a position, by shirt number.
  assert.deepEqual(lineup.home.starters.filter((player) => player.position === 'Defender').map((player) => player.number), ['2', '4', '17']);
  // The bench keeps its registered positions.
  assert.equal(lineup.home.substitutes[0].position, 'Guard');
  assert.deepEqual([lineup.home.coach, lineup.away.coach], [null, null]);
});

test('home and away follow the match, not the order of the rows', () => {
  const swapped = { ...match, team1_player_id: match.team2_player_id, team2_player_id: match.team1_player_id };
  const lineup = mapMilklifeLineup(rows, swapped);
  assert.equal(lineup.home.starters[0].name, 'Sangita Monger');
  assert.equal(lineup.away.starters[0].name, 'Iris Joska De Rouw');
});

test('coaches come from elsewhere', () => {
  const lineup = mapMilklifeLineup(rows, match, { home: 'Coach A', away: null });
  assert.deepEqual([lineup.home.coach, lineup.away.coach], ['Coach A', null]);
});

test('a line-up that is not out yet is null', () => {
  assert.equal(mapMilklifeLineup({ status: 'success', code: 200, data: [] }, match), null);
  assert.equal(mapMilklifeLineup({ status: 'error', code: 404 }, match), null);
  assert.equal(mapMilklifeLineup(rows, null), null);
});

test('MilkLife line-ups fill the same vMix columns', () => {
  const row = toVmixLineupRow({ match: { homeName: 'Indonesia', awayName: 'Bhutan' }, lineup: mapMilklifeLineup(rows, match) }, 'http://x');
  assert.equal(row['home-1-name.Text'], 'Iris Joska De Rouw');
  assert.equal(row['home-1-position.Text'], 'Kiper');
  assert.equal(row['away-1-number.Text'], '1');
  assert.equal(row['home-coach.Text'], '');
});
