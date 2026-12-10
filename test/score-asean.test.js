import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { toAseanResult } from '../src/modules/config/search/asean-search.js';
import { mapAseanMatch } from '../src/modules/score/mappers/asean-match.js';
import {
  aseanMatchId, aseanUrl, isAseanMatchId, parseAseanDetails, parseAseanStats,
} from '../src/modules/score/mappers/asean-page.js';
import { layersFor } from '../src/modules/stats/lib/catalog.js';
import { mapAseanStats } from '../src/modules/stats/mappers/asean-stats.js';

const fixture = (name) => readFileSync(`test/fixtures/${name}`, 'utf8');
const preStats = fixture('asean-stats-lion-city-persib-pre.html');
const ftStats = fixture('asean-stats-persib-shan-ft.html');
const preDetails = fixture('asean-details-lion-city-persib-pre.html');
const ftDetails = fixture('asean-details-persib-shan-ft.html');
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

test('maps the score: stats fragment for goals, details page for status', () => {
  const pre = mapAseanMatch(parseAseanStats(preStats), parseAseanDetails(preDetails), id);
  assert.deepEqual(pre, { id, home: null, away: null, status: 'Scheduled', minute: null, homeTeam: 'Lion City Sailors', awayTeam: 'Persib' });

  const ft = mapAseanMatch(parseAseanStats(ftStats), parseAseanDetails(ftDetails), id);
  assert.deepEqual([ft.home, ft.away, ft.status], [6, 0, 'FT']);

  // The details page is cached for 5 minutes, so it can still show the kickoff time once goals are on the fragment.
  const started = mapAseanMatch({ home: 0, away: 1, rows: new Map() }, parseAseanDetails(preDetails), id);
  assert.deepEqual([started.home, started.away, started.status, started.minute], [0, 1, 'LIVE', null]);

  // Without a details page the last status and team names are kept.
  const previous = { ...started, status: 'HT' };
  const kept = mapAseanMatch({ home: 1, away: 1, rows: new Map() }, null, id, previous);
  assert.deepEqual([kept.home, kept.status, kept.homeTeam], [1, 'HT', 'Lion City Sailors']);

  assert.equal(mapAseanMatch(null, null, id), null);
});

test('maps stats to catalog layers', () => {
  const names = layersFor('asean').map((entry) => entry.layer);
  assert.equal(names.length, 12);
  assert.ok(!names.includes('KartuKuning'));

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
