import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { catalog, layersFor } from '../src/modules/stats/lib/catalog.js';
import { mapBetsapiStats } from '../src/modules/stats/mappers/betsapi-stats.js';
import { formatStat, toStatsLayers } from '../src/modules/stats/mappers/vmix-stats.js';
import { mapEspnLayers } from '../src/modules/stats/mappers/espn-stats.js';
import { mapMilklifeStats } from '../src/modules/stats/mappers/milklife-stats.js';

const persib = JSON.parse(readFileSync('test/fixtures/espn-summary-persib-ft.json', 'utf8'));
const smc = JSON.parse(readFileSync('test/fixtures/milklife-stats-smc.json', 'utf8'));
const names = (source) => layersFor(source).map((entry) => entry.layer);

test('the catalog lists layers in screen order with one name across sources', () => {
  assert.equal(catalog.length, 26);
  assert.equal(new Set(catalog.map((entry) => entry.layer)).size, 26);
  assert.equal(catalog[0].layer, 'PenguasaanBola');
  assert.equal(catalog[0].percent, true);
  assert.equal(layersFor('espn').length, 23);
  assert.equal(layersFor('milklife').length, 17);
  assert.ok(names('espn').includes('Tekel'));
  assert.ok(!names('milklife').includes('Tekel'));
  assert.ok(names('milklife').includes('Intersepsi'));
  assert.deepEqual(layersFor('sportapi'), []);
  for (const entry of catalog) assert.ok(entry.label, entry.layer);
});

test('maps the ESPN Persib boxscore to its layers', () => {
  const stats = mapEspnLayers(persib);
  assert.deepEqual(Object.keys(stats.home), names('espn'));
  assert.deepEqual([stats.home.PenguasaanBola, stats.away.PenguasaanBola], [37, 63]);
  // From accurate / total passes (278/323), not ESPN's rounded passPct of 0.9.
  assert.deepEqual([stats.home.AkurasiUmpan, stats.away.AkurasiUmpan], [86, 90]);
  assert.equal(stats.home.AkurasiTembakan, 50);
  assert.equal(stats.home.Sapuan, 45);
  assert.equal(stats.away.KartuMerah, 1);
  assert.equal(stats.home.Umpan, 323);
  assert.equal(stats.home.UmpanSukses, 278);
  assert.equal(mapEspnLayers({}), null);
});

test('ESPN pass accuracy falls back to passPct without pass counts', () => {
  const without = (team) => ({ ...team, statistics: team.statistics.filter((stat) => !['accuratePasses', 'totalPasses'].includes(stat.name)) });
  const stats = mapEspnLayers({ ...persib, boxscore: { teams: persib.boxscore.teams.map(without) } });
  assert.equal(stats.home.AkurasiUmpan, 90);
  const zero = (team) => ({ ...team, statistics: team.statistics.map((stat) => (stat.name === 'totalPasses' ? { ...stat, displayValue: '0' } : stat)) });
  assert.equal(mapEspnLayers({ ...persib, boxscore: { teams: persib.boxscore.teams.map(zero) } }).home.AkurasiUmpan, 90);
});

test('ESPN before kickoff is all dashes, after kickoff missing counts are zero', () => {
  const withState = (state) => ({
    ...persib,
    header: { ...persib.header, competitions: [{ ...persib.header.competitions[0], status: { type: { state } } }] },
    boxscore: { teams: persib.boxscore.teams.map((team) => ({ ...team, statistics: [] })) },
  });
  const before = mapEspnLayers(withState('pre'));
  assert.ok(Object.values(before.home).every((value) => value === null));
  const live = mapEspnLayers(withState('in'));
  assert.equal(live.home.Tembakan, 0);
  assert.deepEqual([live.home.PenguasaanBola, live.away.PenguasaanBola], [50, 50]);
  assert.equal(live.home.AkurasiUmpan, null);
});

test('maps the MilkLife SMC statistics to its layers', () => {
  const stats = mapMilklifeStats(smc);
  assert.deepEqual(Object.keys(stats.home), names('milklife'));
  assert.equal(stats.home.AkurasiUmpan, 84);
  assert.deepEqual([stats.home.PenguasaanBola, stats.away.PenguasaanBola], [64, 36]);
  assert.deepEqual([stats.home.UmpanGagal, stats.away.UmpanGagal], [56, 77]);
  assert.deepEqual([stats.home.Tembakan, stats.away.Penyelamatan], [33, 10]);
  assert.equal(stats.away.Intersepsi, 35);
});

test('MilkLife before kickoff is all dashes, after kickoff missing counts are zero', () => {
  const before = mapMilklifeStats({ status: 'success', data: [] });
  assert.ok(Object.values(before.away).every((value) => value === null));
  const started = mapMilklifeStats({ status: 'success', data: [{ keterangan: 'FOULS', tim1: 1, tim2: 0 }] });
  assert.equal(started.home.Pelanggaran, 1);
  assert.equal(started.home.Tembakan, 0);
  assert.deepEqual([started.home.PenguasaanBola, started.away.PenguasaanBola], [50, 50]);
  assert.equal(started.home.AkurasiUmpan, null);
  assert.equal(mapMilklifeStats({ status: 'error' }), null);
});

test('BetsAPI maps the eleven available layers and sums all three shot counts', () => {
  const event = JSON.parse(readFileSync('test/fixtures/betsapi-view-lion-city-persib-ft.json', 'utf8')).results[0];
  const stats = mapBetsapiStats(event);
  assert.deepEqual(stats.home, {
    PenguasaanBola: 50, Tembakan: 14, TepatSasaran: 4, TembakanMeleset: 8, TembakanDiblok: 2,
    Penyelamatan: 1, SepakPojok: 5, Offside: 3, Pelanggaran: 14, KartuKuning: 2, KartuMerah: 0,
  });
  assert.deepEqual([stats.away.PenguasaanBola, stats.away.Tembakan, stats.away.KartuKuning], [50, 14, 3]);
  assert.ok(Object.values(mapBetsapiStats({ ...event, time_status: '0' }).home).every((value) => value === null));
});

test('missing BetsAPI counts, partial totals and absent possession stay dashes, reported zero stays zero', () => {
  const event = JSON.parse(readFileSync('test/fixtures/betsapi-view-psim-arema-1h.json', 'utf8')).results[0];
  const stats = mapBetsapiStats(event);
  const layers = toStatsLayers('betsapi', stats);
  const text = (name) => formatStat(layers.find(({ layer }) => layer === name), stats.home[name]);
  assert.equal(text('PenguasaanBola'), '61%');
  assert.equal(text('TembakanDiblok'), '–');
  assert.equal(text('Tembakan'), '–');
  assert.equal(text('Penyelamatan'), '–');
  assert.equal(text('KartuMerah'), '0');
  assert.equal(text('TepatSasaran'), '1');
  const empty = mapBetsapiStats({ ...event, stats: {} });
  assert.deepEqual([empty.home.PenguasaanBola, empty.away.PenguasaanBola], [null, null]);
});
