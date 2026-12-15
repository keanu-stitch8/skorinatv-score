import assert from 'node:assert/strict';
import { test } from 'node:test';
import { statShare, statText, statsView } from '../src/modules/stats/lib/stats.js';
import { toStatsLayers } from '../src/modules/stats/mappers/vmix-stats.js';

test('statsView keeps only the rows the source serves', () => {
  const layers = toStatsLayers('milklife', { home: { PenguasaanBola: 64, Tembakan: 9 }, away: { PenguasaanBola: 36, Tembakan: 4 } });
  const { stats, rows } = statsView({ source: 'milklife', layers });
  assert.equal(stats.home.Tembakan, 9);
  assert.equal(stats.away.PenguasaanBola, 36);
  assert.deepEqual(rows.map((row) => row.layer), [
    'PenguasaanBola', 'Tembakan', 'TepatSasaran', 'Penyelamatan', 'SepakPojok', 'Pelanggaran', 'AkurasiUmpan', 'Offside', 'KartuKuning', 'KartuMerah',
  ]);
});

test('statsView keeps the card rows with "–" when the source has no cards', () => {
  // A source without card layers.
  const layers = toStatsLayers('asean', { home: { Tembakan: 9 }, away: { Tembakan: 4 } })
    .filter((entry) => !entry.layer.startsWith('Kartu'));
  const { stats, rows } = statsView({ source: 'asean', layers });
  assert.deepEqual(rows.slice(-2).map((row) => row.layer), ['KartuKuning', 'KartuMerah']);
  assert.equal(statText(rows.at(-2), stats.home), '–');
  assert.equal(statText(rows.at(-1), stats.away), '–');
});

test('statsView without a source keeps every row empty', () => {
  const { rows, stats } = statsView({ source: null, layers: [] });
  assert.equal(rows.length, 10);
  assert.equal(statText(rows[1], stats.home), '–');
});

test('statText adds the detail layer and statShare splits a bar', () => {
  const row = { layer: 'Umpan', detail: 'UmpanSukses' };
  assert.equal(statText(row, { Umpan: 350, UmpanSukses: 290 }), '350(290)');
  assert.equal(statText({ layer: 'Tembakan' }, { Tembakan: 0 }), '0');
  assert.equal(statText({ layer: 'PenguasaanBola', kind: 'split' }, { PenguasaanBola: 64 }), '64%');
  assert.equal(statText({ layer: 'PenguasaanBola', kind: 'split' }, { PenguasaanBola: null }), '–');
  assert.equal(statText({ layer: 'AkurasiUmpan', percent: true }, { AkurasiUmpan: 84 }), '84%');
  assert.deepEqual(statShare(3, 1), [0.75, 0.25]);
  assert.deepEqual(statShare(0, null), [0, 0]);
});

test('statsForMatch keeps stats of the shown match and blanks stats of another match', async () => {
  const { statsForMatch } = await import('../src/modules/stats/lib/stats.js');
  const layers = toStatsLayers('milklife', { home: { Tembakan: 9 }, away: { Tembakan: 4 } });
  const stats = { source: 'milklife', layers, available: true, connected: true, error: null, matchId: 'a' };
  assert.equal(statsForMatch(stats, 'a'), stats);

  // After the active match changes, the score shows match "b" while the last stats are still those of "a".
  const pending = statsForMatch(stats, 'b');
  assert.equal(pending.pending, true);
  assert.equal(pending.available, false);
  assert.equal(pending.matchId, 'b');
  const { rows, stats: values } = statsView(pending);
  assert.equal(rows.length, 10);
  assert.equal(statText(rows[1], values.home), '–');

  assert.equal(statsForMatch(undefined, 'b').pending, true);
});

test('statBars: one split bar for possession, 0–100 for percentages, counts against the larger side, none without data', async () => {
  const { statBars, statRows } = await import('../src/modules/stats/lib/stats.js');
  const row = (layer) => statRows.find((entry) => entry.layer === layer);
  const bars = (layer, home, away) => statBars(row(layer), { [layer]: home }, { [layer]: away });

  assert.deepEqual(bars('PenguasaanBola', 58, 42), { split: 0.58 });
  assert.deepEqual(bars('AkurasiUmpan', 90, 89), { home: 0.9, away: 0.89 });
  assert.deepEqual(bars('Tembakan', 16, 8), { home: 1, away: 0.5 });
  assert.deepEqual(bars('Pelanggaran', 12, 5), { home: 1, away: 5 / 12 });
  assert.equal(bars('Tembakan', null, 5), null);
  assert.equal(bars('Tembakan', 0, 0), null);
  assert.equal(bars('PenguasaanBola', 0, 0), null);
  assert.equal(bars('KartuKuning', 3, 1), null);
});

test('statLeader marks the higher side of a positive metric only', async () => {
  const { statLeader, statRows } = await import('../src/modules/stats/lib/stats.js');
  const row = (layer) => statRows.find((entry) => entry.layer === layer);
  const lead = (layer, home, away) => statLeader(row(layer), { [layer]: home }, { [layer]: away });

  assert.equal(lead('PenguasaanBola', 58, 42), 'home');
  assert.equal(lead('TepatSasaran', 2, 10), 'away');
  assert.equal(lead('AkurasiUmpan', 90, 89), 'home');
  assert.equal(lead('SepakPojok', 4, 4), null);
  assert.equal(lead('Tembakan', null, 4), null);
  // Fouls, offsides and cards are not something to lead in.
  assert.equal(lead('Pelanggaran', 12, 5), null);
  assert.equal(lead('Offside', 3, 0), null);
  assert.equal(lead('KartuKuning', 3, 1), null);
});
