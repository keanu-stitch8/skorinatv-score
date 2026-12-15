import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { toAseanResult } from '../src/modules/config/search/asean-search.js';
import { mapAseanMatch } from '../src/modules/score/mappers/asean-match.js';
import {
  aseanMatchId, aseanUrl, isAseanMatchId, parseAseanDetails, parseAseanStats,
} from '../src/modules/score/mappers/asean-page.js';
import { layersFor } from '../src/modules/stats/lib/catalog.js';
import { mapAseanStats, withBetsapiStats } from '../src/modules/stats/mappers/asean-stats.js';

const fixture = (name) => readFileSync(`test/fixtures/${name}`, 'utf8');
const preStats = fixture('asean-stats-lion-city-persib-pre.html');
const ftStats = fixture('asean-stats-persib-shan-ft.html');
const preDetails = fixture('asean-details-lion-city-persib-pre.html');
const ftDetails = fixture('asean-details-persib-shan-ft.html');
const htStats = fixture('asean-stats-lion-city-persib-ht.html');
const id = 'asean-club-championship/d2cx60lkh9ghb52hcrm1ma2ok';

test('reads the match ID from a pasted page URL', () => {
  const url = 'https://aseanutdfc.com/asean-club-championship/match/d2cx60lkh9ghb52hcrm1ma2ok/details';
  assert.equal(aseanMatchId(url), id);
  assert.equal(aseanMatchId(`  ${url}?tab=stats#x  `), id);
  assert.equal(aseanMatchId('https://www.aseanutdfc.com/asean-club-championship/match/d2cx60lkh9ghb52hcrm1ma2ok/stats'), id);
  assert.equal(aseanMatchId('https://aseanutdfc.com/asean-championship/match/3860alcnfbut9fghyv01m4zdg'), 'asean-championship/3860alcnfbut9fghyv01m4zdg');
  assert.equal(aseanMatchId(id), id);
  assert.equal(aseanMatchId('https://example.com/asean-club-championship/match/d2cx60lkh9ghb52hcrm1ma2ok/details'), null);
  assert.equal(aseanMatchId('https://aseanutdfc.com/asean-club-championship/matches'), null);
  assert.equal(aseanMatchId(''), null);
  assert.equal(isAseanMatchId('../etc/passwd'), false);
  assert.equal(aseanUrl(id, 'stats'), 'https://aseanutdfc.com/asean-club-championship/match/d2cx60lkh9ghb52hcrm1ma2ok/stats');
  assert.equal(aseanUrl(id, 'stats', 1796902683000), 'https://aseanutdfc.com/asean-club-championship/match/d2cx60lkh9ghb52hcrm1ma2ok/stats?_=1796902683000');
});

test('parses the details page before kickoff and after full time', () => {
  assert.deepEqual(parseAseanDetails(preDetails), {
    home: 'Lion City Sailors',
    away: 'Persib',
    kickoffAt: '2026-12-10T11:30:00.000Z',
    competition: 'ASEAN Club Championship Shopee Cup 2026 · Group B',
    homeScore: null,
    awayScore: null,
    status: 'Scheduled',
    minute: null,
  });
  const ft = parseAseanDetails(ftDetails);
  assert.deepEqual([ft.home, ft.away, ft.homeScore, ft.awayScore, ft.status], ['Persib', 'Shan United', 6, 0, 'FT']);
  assert.equal(parseAseanDetails('<html>404</html>'), null);
});

test('reads live statuses the details page may show', () => {
  const page = (status) => ftDetails.replace(/<h3>FT\s*<\/h3>/, `<h3>${status}</h3>`);
  const read = (status) => {
    const { status: value, minute } = parseAseanDetails(page(status));
    return [value, minute];
  };
  assert.deepEqual(read("67'"), ['LIVE', '67']);
  assert.deepEqual(read("45+2'"), ['LIVE', '45+2']);
  assert.deepEqual(read('HT'), ['HT', null]);
  assert.deepEqual(read('Half Time'), ['HT', null]);
  assert.deepEqual(read('LIVE'), ['LIVE', null]);
  assert.deepEqual(read('Playing'), ['LIVE', null]);
  assert.deepEqual(read('Postponed'), ['Cancelled', null]);
});

test('parses the stats fragment', () => {
  const pre = parseAseanStats(preStats);
  assert.deepEqual([pre.home, pre.away, pre.rows.size], [null, null, 0]);

  const ft = parseAseanStats(ftStats);
  assert.deepEqual([ft.home, ft.away], [6, 0]);
  assert.deepEqual(ft.rows.get('Possession (%)'), { home: 61, away: 39 });
  assert.deepEqual(ft.rows.get('Corners'), { home: 8, away: 3 });
  assert.deepEqual(ft.rows.get('Accurate Passes'), { home: 479, away: 283 });
  assert.equal(ft.rows.get('Pass Accuracy (%)').home, 90.207156308851);
  assert.ok(!ft.rows.has('Yellow Cards — unavailable'));
  assert.ok(!ft.rows.has('Yellow Cards'));
  assert.equal(parseAseanStats('<html>404</html>'), null);
});

test('maps the score, status and team names from the details page', () => {
  const ft = mapAseanMatch(parseAseanDetails(ftDetails), id);
  assert.deepEqual([ft.home, ft.away, ft.status, ft.minute], [6, 0, 'FT', null]);
  assert.ok(ft.homeTeam && ft.awayTeam);

  // A page without team names keeps the last ones.
  const live = { home: '', away: '', homeScore: 1, awayScore: 1, status: 'LIVE', minute: '67' };
  const kept = mapAseanMatch(live, id, { id, homeTeam: 'Lion City Sailors', awayTeam: 'Persib' });
  assert.deepEqual([kept.home, kept.status, kept.minute, kept.homeTeam], [1, 'LIVE', '67', 'Lion City Sailors']);

  assert.equal(mapAseanMatch(null, id), null);
});

test('maps stats to catalog layers', () => {
  const names = layersFor('asean').map((entry) => entry.layer);
  assert.equal(names.length, 14);
  assert.ok(names.includes('KartuKuning') && names.includes('KartuMerah'));

  const ft = mapAseanStats(parseAseanStats(ftStats));
  assert.deepEqual(Object.keys(ft.home), names);
  assert.deepEqual([ft.home.PenguasaanBola, ft.away.PenguasaanBola], [61, 39]);
  // Total shots = on target + off target + blocked: Persib 8 + 16 + 5, Shan 1 + 2 + 3.
  assert.deepEqual([ft.home.Tembakan, ft.away.Tembakan], [29, 6]);
  assert.deepEqual([ft.home.AkurasiUmpan, ft.away.AkurasiUmpan], [90, 81]);
  assert.deepEqual([ft.home.SepakPojok, ft.home.Penyelamatan, ft.away.Penyelamatan], [8, 1, 2]);

  const pre = mapAseanStats(parseAseanStats(preStats));
  assert.ok(Object.values(pre.home).every((value) => value === null));
  assert.equal(mapAseanStats(null), null);
});

// Persib vs Shan United on BetsAPI (event 13159074, full time): another provider, so its figures differ from Opta's.
const betsEvent = {
  time_status: '3',
  stats: {
    on_target: ['11', '1'], off_target: ['12', '2'], shots_blocked: ['2', '1'], saves: ['1', '3'], corners: ['8', '3'],
    fouls: ['10', '9'], offsides: ['0', '1'], yellowcards: ['0', '2'], redcards: ['0', '0'], possession_rt: ['50', '50'],
  },
};

test('BetsAPI fills only the rows the stats tab leaves out', () => {
  // Full time: the tab has the shot rows but no card rows (Shan had two yellow cards).
  const ft = mapAseanStats(withBetsapiStats(parseAseanStats(ftStats), betsEvent));
  const site = mapAseanStats(parseAseanStats(ftStats));
  for (const layer of ['PenguasaanBola', 'Tembakan', 'TepatSasaran', 'Penyelamatan', 'SepakPojok', 'Pelanggaran', 'Offside', 'AkurasiTembakan']) {
    assert.deepEqual([ft.home[layer], ft.away[layer]], [site.home[layer], site.away[layer]], layer);
  }
  assert.deepEqual([ft.home.KartuKuning, ft.away.KartuKuning, ft.away.KartuMerah], [0, 2, 0]);

  // Half-time: the tab leaves "Shots on target" and "Saves" out; those come from BetsAPI, the rest stays the site's.
  const ht = mapAseanStats(withBetsapiStats(parseAseanStats(htStats), betsEvent));
  assert.deepEqual([ht.home.TepatSasaran, ht.away.TepatSasaran, ht.home.Penyelamatan, ht.away.Penyelamatan], [11, 1, 1, 3]);
  // Total shots: BetsAPI on target + the site's off target and blocked (5 + 1, 2 + 1).
  assert.deepEqual([ht.home.Tembakan, ht.away.Tembakan], [17, 4]);
  assert.deepEqual([ht.home.PenguasaanBola, ht.home.SepakPojok, ht.home.KartuKuning], [55, 3, 1]);
  assert.equal(Math.round(ht.home.AkurasiTembakan), Math.round((11 / 17) * 100));
});

test('without a started BetsAPI event the stats tab is used as it is', () => {
  const stats = parseAseanStats(htStats);
  assert.equal(withBetsapiStats(stats, null), stats);
  assert.equal(withBetsapiStats(stats, { time_status: '0', stats: betsEvent.stats }), stats);
  assert.equal(withBetsapiStats(null, betsEvent), null);
  // Possession is never taken from BetsAPI.
  const pre = withBetsapiStats(parseAseanStats(preStats), betsEvent);
  assert.ok(!pre.rows.has('Possession (%)'));
});

test('search result from the details page', () => {
  assert.deepEqual(toAseanResult(preDetails, id), {
    id,
    home: 'Lion City Sailors',
    away: 'Persib',
    kickoffAt: '2026-12-10T11:30:00.000Z',
    competition: 'ASEAN Club Championship Shopee Cup 2026 · Group B',
    status: 'Scheduled',
  });
  assert.equal(toAseanResult('<html></html>', id), null);
});

test('competition: official name from the URL, sponsor, year and stage from the title', () => {
  const page = (slug, title) => preDetails
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${title}</title>`)
    .replace('/asean-club-championship/match/', `/${slug}/match/`);
  const read = (slug, title) => parseAseanDetails(page(slug, title)).competition;
  assert.equal(read('asean-championship', 'HYUNDAI CUP™ 2026: Vietnam vs Thailand - Final'), 'ASEAN Championship Hyundai Cup 2026 · Final');
  assert.equal(read('asean-u23-championship', 'U-23 CUP 2026: Vietnam vs Thailand - Final'), 'ASEAN U23 Championship U-23 Cup 2026 · Final');
  assert.equal(
    read('asean-club-championship', 'SHOPEE CUP™ 2026: 1st Group A vs 4th Group B - Quarter-finals'),
    'ASEAN Club Championship Shopee Cup 2026 · Quarter-finals',
  );
  // Over the 60 characters the form takes: the official part is dropped.
  assert.equal(
    read('asean-womens-club-championship-series', 'MSIG CUP™ 2026: A vs B - Group Stage Matchday 3'),
    'MSIG Cup 2026 · Group Stage Matchday 3',
  );
  const withoutUrl = preDetails.replace(/<meta property="og:url"[^>]*>/, '');
  assert.equal(parseAseanDetails(withoutUrl).competition, 'Shopee Cup 2026 · Group B');
});
