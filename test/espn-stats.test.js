import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { gtColumn, layersFor, vmixField } from '../src/modules/stats/lib/catalog.js';
import { statRows } from '../src/modules/stats/lib/stats.js';
import { mapEspnLayers } from '../src/modules/stats/mappers/espn-stats.js';
import { mapMilklifeStats } from '../src/modules/stats/mappers/milklife-stats.js';
import { toStatsLayers, toVmixStatsRow } from '../src/modules/stats/mappers/vmix-stats.js';

const leg1 = JSON.parse(readFileSync(new URL('./fixtures/espn-summary-2026-09-16.json', import.meta.url)));
const smc = JSON.parse(readFileSync(new URL('./fixtures/milklife-stats-smc.json', import.meta.url)));

// The first leg was played in Seoul. Swap sides to stand in for the Persib home match.
const swapped = {
  header: { competitions: [{ status: { type: { state: 'post' } } }] },
  boxscore: {
    teams: leg1.boxscore.teams.map((team) => ({ ...team, homeAway: team.homeAway === 'home' ? 'away' : 'home' })),
  },
};

test('maps the first-leg boxscore with Persib at home', () => {
  const stats = mapEspnLayers(swapped);
  assert.equal(stats.home.PenguasaanBola, 40);
  assert.equal(stats.away.PenguasaanBola, 60);
  assert.equal(stats.home.Tembakan, 5);
  assert.equal(stats.home.Umpan, 382);
  assert.equal(stats.home.UmpanSukses, 310);
  assert.equal(stats.away.SepakPojok, 6);
});

test('possession 0 vs 0 at kickoff is 50 vs 50', () => {
  const kickoff = {
    header: { competitions: [{ status: { type: { state: 'in' } } }] },
    boxscore: { teams: swapped.boxscore.teams.map((t) => ({ ...t, statistics: [{ name: 'possessionPct', displayValue: '0' }, { name: 'totalShots', displayValue: '0' }] })) },
  };
  const stats = mapEspnLayers(kickoff);
  assert.deepEqual([stats.home.PenguasaanBola, stats.away.PenguasaanBola], [50, 50]);
  assert.equal(stats.home.Tembakan, 0);
});

const persib = { homeName: 'Persib Bandung', awayName: 'FC Seoul' };

test('vMix columns are lowercase with hyphens', () => {
  assert.equal(gtColumn('home', 'PenguasaanBola'), 'home-penguasaan-bola');
  assert.equal(gtColumn('away', 'AkurasiUmpanSilang'), 'away-akurasi-umpan-silang');
  assert.equal(gtColumn('home', 'Offside'), 'home-offside');
  assert.equal(vmixField('home-score'), 'home-score.Text');
});

test('vMix row carries every layer of the source in catalog order', () => {
  const layers = toStatsLayers('espn', mapEspnLayers(swapped));
  const row = toVmixStatsRow({ home: 1, away: 0 }, { source: 'espn', layers }, persib);
  const keys = Object.keys(row);
  assert.deepEqual(keys.slice(0, 4), ['home-name.Text', 'away-name.Text', 'home-score.Text', 'away-score.Text']);
  assert.deepEqual(keys.slice(4, 6), ['home-penguasaan-bola.Text', 'away-penguasaan-bola.Text']);
  assert.equal(keys.length, 4 + 2 * layersFor('espn').length);
  assert.equal(row['home-score.Text'], '1');
  assert.equal(row['home-penguasaan-bola.Text'], '40%');
  assert.equal(row['away-umpan.Text'], '552');
  assert.equal(row['home-kartu-merah.Text'], '0');
  assert.ok('home-tekel.Text' in row);
});

test('vMix row of a MilkLife match has only MilkLife layers', () => {
  const row = toVmixStatsRow({ home: 7, away: 0 }, { source: 'milklife', layers: toStatsLayers('milklife', mapMilklifeStats(smc)) }, persib);
  assert.equal(row['home-akurasi-umpan.Text'], '84%');
  assert.equal(row['away-umpan-gagal.Text'], '77');
  assert.equal('home-tekel.Text' in row, false);
  assert.equal(Object.keys(row).length, 4 + 2 * 17);
});

test('vMix row without a stats source has names and score only', () => {
  const row = toVmixStatsRow({ home: null, away: null }, { source: null, layers: [] }, null);
  assert.deepEqual(row, { 'home-name.Text': '–', 'away-name.Text': '–', 'home-score.Text': '–', 'away-score.Text': '–' });
  const before = toVmixStatsRow({ home: 0, away: 0 }, { source: 'milklife', layers: toStatsLayers('milklife', null) }, persib);
  assert.equal(before['home-penguasaan-bola.Text'], '–');
  assert.equal(before['away-tembakan.Text'], '–');
});

test('graphic rows refer to catalog layers', () => {
  const all = new Set(layersFor('espn').concat(layersFor('milklife')).map((entry) => entry.layer));
  for (const row of statRows) {
    assert.ok(all.has(row.layer), row.layer);
    if (row.detail) assert.ok(all.has(row.detail), row.detail);
  }
  assert.equal(statRows.length, 10);
});
