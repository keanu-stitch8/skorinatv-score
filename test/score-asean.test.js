import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { toAseanResult } from '../src/modules/config/search/asean-search.js';
import { mapAseanMatch } from '../src/modules/score/mappers/asean-match.js';
import {
  aseanMatchId, aseanUrl, isAseanMatchId, parseAseanDetails, parseAseanScores, parseAseanStats, parseAseanTimeline,
  withAseanTimeline,
} from '../src/modules/score/mappers/asean-page.js';
import { layersFor } from '../src/modules/stats/lib/catalog.js';
import { mapAseanStats } from '../src/modules/stats/mappers/asean-stats.js';

const fixture = (name) => readFileSync(`test/fixtures/${name}`, 'utf8');
const preStats = fixture('asean-stats-lion-city-persib-pre.html');
const ftStats = fixture('asean-stats-persib-shan-ft.html');
const preDetails = fixture('asean-details-lion-city-persib-pre.html');
const ftDetails = fixture('asean-details-persib-shan-ft.html');
const htScores = fixture('asean-scores-lion-city-persib-ht.json');
const ftScores = fixture('asean-scores-persib-shan-ft.json');
const htStats = fixture('asean-stats-lion-city-persib-ht.html');
const htTimeline = fixture('asean-timeline-lion-city-persib-ht.html');
const ftTimeline = fixture('asean-timeline-persib-shan-ft.html');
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
  assert.equal(aseanUrl(id, 'live/scores'), 'https://aseanutdfc.com/asean-club-championship/match/d2cx60lkh9ghb52hcrm1ma2ok/live/scores');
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

test('parses the live scores JSON: score, status and minute', () => {
  assert.deepEqual(parseAseanScores(htScores), { home: 1, away: 0, status: 'HT', minute: null });
  assert.deepEqual(parseAseanScores(ftScores), { home: 6, away: 0, status: 'FT', minute: null });

  const scores = (match) => parseAseanScores({ match: { ...JSON.parse(htScores).match, ...match } });
  const read = (match) => {
    const { status, minute } = scores(match);
    return [status, minute];
  };
  assert.deepEqual(read({ periodId: 1, matchTime: 23 }), ['LIVE', '23']);
  assert.deepEqual(read({ periodId: 1, matchTime: 47 }), ['LIVE', '45+2']);
  assert.deepEqual(read({ periodId: 2, matchTime: '67' }), ['LIVE', '67']);
  assert.deepEqual(read({ periodId: 2, matchTime: 94 }), ['LIVE', '90+4']);
  assert.deepEqual(read({ periodId: 3, matchTime: 98 }), ['LIVE', '98']);
  assert.deepEqual(read({ periodId: 2, matchTime: null }), ['LIVE', null]);
  assert.deepEqual(read({ periodId: 5, matchTime: 120 }), ['LIVE', null]);
  assert.deepEqual(read({ periodId: 12 }), ['HT', null]);
  assert.deepEqual(read({ periodId: 16 }), ['Scheduled', null]);
  assert.deepEqual(read({ matchStatus: 'Fixture', home_score: null, away_score: null, home_score_fe: null, away_score_fe: null }), ['Scheduled', null]);
  assert.deepEqual(read({ matchStatus: 'Postponed' }), ['Postponed', null]);
  assert.deepEqual(read({ matchStatus: 'Abandoned' }), ['Cancelled', null]);

  // The site's rule: the extra-time pair once extra time or penalties have goals, penalties shown apart.
  const aet = scores({ matchStatus: 'Played', periodId: 14, home_score: 1, away_score: 1, et_home: 2, et_away: 1 });
  assert.deepEqual([aet.home, aet.away, aet.status], [2, 1, 'AET']);
  const pens = scores({ matchStatus: 'Played', periodId: 14, et_home: 1, et_away: 1, pen_home: 4, pen_away: 3 });
  assert.deepEqual([pens.home, pens.away, pens.status], [1, 1, 'PENS']);

  assert.equal(parseAseanScores('<html>404</html>'), null);
  assert.equal(parseAseanScores('{"match":{"matchStatus":"Unknown"}}'), null);
  assert.equal(parseAseanScores('{}'), null);
});

test('maps the score from the live scores JSON, team names from the details page', () => {
  const ht = mapAseanMatch(parseAseanScores(htScores), parseAseanDetails(preDetails), id);
  assert.deepEqual(ht, { id, home: 1, away: 0, status: 'HT', minute: null, homeTeam: 'Lion City Sailors', awayTeam: 'Persib' });

  // Without a details page the last team names are kept.
  const kept = mapAseanMatch({ home: 1, away: 1, status: 'LIVE', minute: '67' }, null, id, ht);
  assert.deepEqual([kept.home, kept.status, kept.minute, kept.homeTeam], [1, 'LIVE', '67', 'Lion City Sailors']);

  assert.equal(mapAseanMatch(null, null, id), null);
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

test('counts shots and cards per side from the live timeline', () => {
  assert.deepEqual(parseAseanTimeline(ftTimeline), {
    home: { missed: 16, blocked: 5, saved: 2, yellow: 0, red: 0 },
    away: { missed: 2, blocked: 3, saved: 1, yellow: 2, red: 0 },
  });
  // Half-time of Lion City Sailors vs Persib ("Persib" in the header, "Persib Bandung" in the commentary).
  assert.deepEqual(parseAseanTimeline(htTimeline), {
    home: { missed: 5, blocked: 1, saved: 1, yellow: 1, red: 0 },
    away: { missed: 2, blocked: 2, saved: 0, yellow: 1, red: 0 },
  });
  // Before any score line the short header names decide the side.
  const early = htTimeline.replace(/<p>First Half ends[^<]*<\/p>/, '<p>-</p>')
    .replace('<p>Hami Syahin (Lion City Sailors) is shown the yellow card for a bad foul.</p>',
      '<p>Hami Syahin (Lion City Sailors) is shown the second yellow card.</p>');
  const counts = parseAseanTimeline(early);
  assert.deepEqual([counts.home.yellow, counts.home.red, counts.away.yellow], [0, 1, 1]);
  assert.equal(parseAseanTimeline('<html>404</html>'), null);
});

test('timeline and score replace the shot, save and card rows of the stats tab', () => {
  // At full time the result equals the site's own stats tab.
  const ft = mapAseanStats(withAseanTimeline(parseAseanStats(ftStats), parseAseanTimeline(ftTimeline), parseAseanScores(ftScores)));
  const site = mapAseanStats(parseAseanStats(ftStats));
  for (const layer of ['Tembakan', 'TepatSasaran', 'TembakanMeleset', 'TembakanDiblok', 'AkurasiTembakan', 'Penyelamatan']) {
    assert.deepEqual([ft.home[layer], ft.away[layer]], [site.home[layer], site.away[layer]], layer);
  }
  assert.deepEqual([ft.home.KartuKuning, ft.away.KartuKuning, ft.away.KartuMerah], [0, 2, 0]);

  // Live, the stats tab leaves "Shots on target" and "Saves" out, which read as 0.
  const live = mapAseanStats(parseAseanStats(htStats));
  assert.deepEqual([live.home.Tembakan, live.home.TepatSasaran], [0, 0]);
  const ht = mapAseanStats(withAseanTimeline(parseAseanStats(htStats), parseAseanTimeline(htTimeline), parseAseanScores(htScores)));
  assert.deepEqual([ht.home.Tembakan, ht.away.Tembakan, ht.home.TepatSasaran, ht.away.TepatSasaran], [8, 4, 2, 0]);
  assert.deepEqual([ht.home.Penyelamatan, ht.away.Penyelamatan, ht.home.AkurasiTembakan], [0, 1, 25]);
  assert.deepEqual([ht.home.KartuKuning, ht.away.KartuKuning], [1, 1]);

  // Without the timeline the stats tab is used as it is.
  const stats = parseAseanStats(htStats);
  assert.equal(withAseanTimeline(stats, null, null), stats);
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
