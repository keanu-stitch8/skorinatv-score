import assert from 'node:assert/strict';
import { test } from 'node:test';
import { statShare, statText, statsView } from '../src/modules/stats/lib/stats.js';
import { toStatsLayers } from '../src/modules/stats/mappers/vmix-stats.js';

test('statsView keeps only the rows the source serves', () => {
  const layers = toStatsLayers('milklife', { home: { PenguasaanBola: 64, Tembakan: 9 }, away: { PenguasaanBola: 36, Tembakan: 4 } });
  const { stats, rows } = statsView({ source: 'milklife', layers });
  assert.equal(stats.home.Tembakan, 9);
  assert.equal(stats.away.PenguasaanBola, 36);
  // MilkLife has no tackles.
  assert.ok(!rows.some((row) => row.layer === 'Tekel'));
  assert.equal(rows[0].layer, 'PenguasaanBola');
});

test('statsView without a source keeps every row empty', () => {
  const { rows, stats } = statsView({ source: null, layers: [] });
  assert.ok(rows.some((row) => row.layer === 'Tekel'));
  assert.equal(statText(rows[1], stats.home), '–');
});

test('statText adds the detail layer and statShare splits a bar', () => {
  const row = { layer: 'Umpan', detail: 'UmpanSukses' };
  assert.equal(statText(row, { Umpan: 350, UmpanSukses: 290 }), '350(290)');
  assert.equal(statText({ layer: 'Tembakan' }, { Tembakan: 0 }), '0');
  assert.equal(statText({ layer: 'PenguasaanBola', kind: 'split' }, { PenguasaanBola: 64 }), '64%');
  assert.equal(statText({ layer: 'PenguasaanBola', kind: 'split' }, { PenguasaanBola: null }), '–');
  assert.deepEqual(statShare(3, 1), [0.75, 0.25]);
  assert.deepEqual(statShare(0, null), [0, 0]);
});
