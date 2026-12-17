import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  kickoffLabel, kickoffParts, listKickoffLabel, matchPath, matchTitle, parseMatchInput, publicMatch, resolveMatchPath, scheduleFromResult,
  defaultStandingsSource, seedMatch, slugify,
} from '../src/modules/config/lib/match.js';

const valid = {
  homeName: ' Indonesia Putri ', awayName: 'Bhutan Putri', homeColor: '#e11d2e', awayColor: '',
  competition: 'FIFA Matchday', date: '2026-11-29', time: '19:00', sportapiFixtureId: '', espnEventId: '',
};

test('parses a manual match and stores kickoff as WIB', () => {
  const { value, errors } = parseMatchInput(valid);
  assert.equal(errors, undefined);
  assert.deepEqual(value, {
    homeName: 'Indonesia Putri', awayName: 'Bhutan Putri', homeColor: '#E11D2E', awayColor: '#E5364D',
    competition: 'FIFA Matchday', kickoffAt: '2026-11-29T12:00:00.000Z',
    sportapiFixtureId: null, sportapiLabel: null, espnEventId: null, espnLabel: null,
    milklifeMatchId: null, milklifeLabel: null, aseanMatchId: null, aseanLabel: null,
    betsapiEventId: null, betsapiLabel: null, ileagueMatchId: null, ileagueLabel: null, scoreSource: 'manual', statsSource: null, lineupSource: null, standingsSource: null,
  });
});

const milklifeId = '4bbc36d4-78ac-4e26-9638-b2d87c5cb625';

test('validates the score and stats sources', () => {
  assert.ok(parseMatchInput({ ...valid, scoreSource: 'fotmob' }).errors.scoreSource);
  assert.ok(parseMatchInput({ ...valid, statsSource: 'sportapi' }).errors.statsSource);
  assert.equal(parseMatchInput({ ...valid, scoreSource: 'espn' }).errors.scoreSource, 'Pilih laga ESPN untuk sumber skor.');
  assert.equal(
    parseMatchInput({ ...valid, scoreSource: 'manual', statsSource: 'milklife' }).errors.statsSource,
    'Pilih laga MilkLife untuk sumber statistik.',
  );
  assert.equal(
    parseMatchInput({ ...valid, scoreSource: 'milklife', milklifeMatchId: '123' }).errors.milklifeMatchId,
    'ID laga MilkLife harus UUID.',
  );
  assert.equal(parseMatchInput({ ...valid, scoreSource: 'manual', statsSource: '' }).value.statsSource, null);
});

test('keeps only the provider IDs that a source uses', () => {
  const { value } = parseMatchInput({
    ...valid, scoreSource: 'espn', statsSource: '', sportapiFixtureId: '19234567', sportapiLabel: 'x',
    espnEventId: '401912753', espnLabel: 'A vs B', milklifeMatchId: milklifeId, milklifeLabel: 'y',
  });
  assert.equal(value.scoreSource, 'espn');
  assert.equal(value.statsSource, null);
  assert.equal(value.espnEventId, '401912753');
  assert.equal(value.espnLabel, 'A vs B');
  assert.equal(value.sportapiFixtureId, null);
  assert.equal(value.sportapiLabel, null);
  assert.equal(value.milklifeMatchId, null);
  assert.equal(value.milklifeLabel, null);

  const both = parseMatchInput({
    ...valid, scoreSource: 'milklife', statsSource: 'milklife', milklifeMatchId: milklifeId.toUpperCase(), milklifeLabel: 'y',
  }).value;
  assert.equal(both.milklifeMatchId, milklifeId);
  assert.equal(both.milklifeLabel, 'y');
});

test('a form without sources takes them from the provider IDs', () => {
  const { value } = parseMatchInput({ ...valid, sportapiFixtureId: '1', espnEventId: '2' });
  assert.equal(value.scoreSource, 'sportapi');
  assert.equal(value.statsSource, 'espn');
});

test('reports each invalid field', () => {
  const { errors, value } = parseMatchInput({
    ...valid, homeName: '', awayColor: 'red', date: '2026-02-31', sportapiFixtureId: 'abc', espnEventId: '12x',
  });
  assert.equal(value, undefined);
  assert.deepEqual(Object.keys(errors).sort(), ['awayColor', 'espnEventId', 'homeName', 'kickoff', 'sportapiFixtureId']);
  assert.ok(parseMatchInput({ ...valid, awayName: 'x'.repeat(41) }).errors.awayName);
  assert.ok(parseMatchInput({ ...valid, time: '7pm' }).errors.kickoff);
  assert.ok(parseMatchInput(null).errors.homeName);
});

test('keeps API labels only together with an ID', () => {
  const { value } = parseMatchInput({
    ...valid, sportapiFixtureId: ' 19234567 ', sportapiLabel: 'Indonesia W vs Bhutan W', espnLabel: 'stale',
  });
  assert.equal(value.sportapiFixtureId, '19234567');
  assert.equal(value.sportapiLabel, 'Indonesia W vs Bhutan W');
  assert.equal(value.espnEventId, null);
  assert.equal(value.espnLabel, null);
});

test('formats kickoff in WIB', () => {
  assert.equal(kickoffLabel('2026-11-29T12:00:00.000Z'), '29 November 2026 · 19.00 WIB');
  assert.deepEqual(kickoffParts('2026-11-29T17:30:00.000Z'), { date: '2026-11-30', time: '00:30' });
});

test('the match list says Today for a kickoff on the current WIB date', () => {
  const now = new Date('2026-11-29T16:59:00.000Z'); // 23.59 WIB
  assert.equal(listKickoffLabel('2026-11-29T12:00:00.000Z', now), 'Today · 19.00 WIB');
  assert.equal(listKickoffLabel('2026-11-28T17:00:00.000Z', now), 'Today · 00.00 WIB');
  assert.equal(listKickoffLabel('2026-11-29T17:00:00.000Z', now), '30 November 2026 · 00.00 WIB');
});

test('public match carries what the outputs need', () => {
  const match = {
    id: 'm1', homeName: 'A', awayName: 'B', homeColor: '#111111', awayColor: '#222222', competition: 'C',
    kickoffAt: '2026-11-29T12:00:00.000Z', sportapiFixtureId: '1', sportapiLabel: 'A vs B', espnEventId: null,
    espnLabel: null, milklifeMatchId: null, milklifeLabel: null, scoreSource: 'sportapi', statsSource: null,
    artworkUpdatedAt: '2026-11-26T10:00:00.000Z',
  };
  assert.deepEqual(publicMatch(match), {
    id: 'm1', homeName: 'A', awayName: 'B', homeColor: '#111111', awayColor: '#222222', competition: 'C',
    kickoffAt: match.kickoffAt, kickoffLabel: '29 November 2026 · 19.00 WIB',
    scoreSource: 'sportapi', statsSource: null, lineupSource: null, standingsSource: null, sportapi: true, espn: false, milklife: false, asean: false, betsapi: false,
    artworkUrl: `/api/config/matches/m1/artwork?v=${Date.parse(match.artworkUpdatedAt)}`,
    scoreArtworkUrl: null,
    lineupArtworkUrl: null,
    hosts: [], homeLogoUrl: null, awayLogoUrl: null,
  });
  const hosts = [{ name: 'NAP', ig: 'nanatakgentar' }];
  const withLogo = publicMatch({ ...match, hosts, homeLogoUpdatedAt: '2026-12-10T10:00:00.000Z', awayLogoUpdatedAt: null });
  assert.deepEqual(withLogo.hosts, hosts);
  assert.equal(withLogo.homeLogoUrl, `/api/config/matches/m1/logo/home?v=${Date.parse('2026-12-10T10:00:00.000Z')}`);
  assert.equal(withLogo.awayLogoUrl, null);
  assert.equal(publicMatch({ ...match, artworkUpdatedAt: null }).artworkUrl, null);
  assert.equal(publicMatch({ ...match, scoreArtworkUpdatedAt: '2026-12-10T10:00:00.000Z' }).scoreArtworkUrl, `/api/config/matches/m1/score-artwork?v=${Date.parse('2026-12-10T10:00:00.000Z')}`);
  assert.equal(publicMatch({ ...match, lineupArtworkUpdatedAt: '2026-12-14T10:00:00.000Z' }).lineupArtworkUrl, `/api/config/matches/m1/lineup-artwork?v=${Date.parse('2026-12-14T10:00:00.000Z')}`);
  const milklife = publicMatch({ ...match, scoreSource: 'manual', statsSource: 'milklife', milklifeMatchId: 'x' });
  assert.deepEqual([milklife.sportapi, milklife.espn, milklife.milklife], [false, false, true]);
  assert.equal(publicMatch({ ...match, scoreSource: 'espn', espnEventId: '2' }).espn, false);
  assert.equal(publicMatch(null), null);
  assert.equal(matchTitle(match), 'A vs B');
});

test('seed is the Persib match that the migration inserts', () => {
  assert.equal(seedMatch.id, '00000000-0000-4000-8000-000000002511');
  assert.equal(kickoffLabel(seedMatch.kickoffAt), '25 November 2026 · 19.15 WIB');
  assert.equal(seedMatch.sportapiFixtureId, '18612737');
  assert.equal(seedMatch.espnEventId, '401912753');
});

test('a picked schedule fills the form and the default sources', async () => {
  assert.deepEqual(scheduleFromResult('espn', {
    id: '401936999', home: 'Indonesia', away: 'Bhutan', league: '2026-womens-international-friendly', kickoffUtc: '2026-11-29T12:00Z',
  }), {
    homeName: 'Indonesia', awayName: 'Bhutan', competition: 'Womens International Friendly', date: '2026-11-29', time: '19:00',
    espnEventId: '401936999', espnLabel: 'Indonesia vs Bhutan', scoreSource: 'espn', statsSource: 'espn',
  });
  const sportapi = scheduleFromResult('sportapi', {
    id: '19234567', home: 'Indonesia W', away: 'Bhutan W', league: 'Internationals Women', kickoffUtc: '2026-11-29T12:00:00Z',
  });
  assert.equal(sportapi.competition, 'Internationals Women');
  assert.equal(sportapi.sportapiFixtureId, '19234567');
  assert.equal(sportapi.scoreSource, 'sportapi');
  assert.equal(sportapi.statsSource, null);
  const milklife = scheduleFromResult('milklife', {
    id: milklifeId, home: 'Indonesia', away: 'Bhutan', kickoffAt: '2026-11-29T12:30:00.000Z', competition: 'Fifa Match Day · Semi Final',
  });
  assert.deepEqual([milklife.date, milklife.time, milklife.competition], ['2026-11-29', '19:30', 'Fifa Match Day · Semi Final']);
  assert.equal(milklife.milklifeMatchId, milklifeId);
  assert.equal(milklife.statsSource, 'milklife');
  assert.equal(scheduleFromResult('espn', { id: '1', home: 'A', away: 'B', league: '', kickoffUtc: null }).date, undefined);
});

test('a picked source fills only its ID and label', async () => {
  const { sourceFromResult } = await import('../src/modules/config/lib/match.js');
  assert.deepEqual(sourceFromResult('milklife', { id: milklifeId, home: 'Indonesia', away: 'Bhutan' }), {
    milklifeMatchId: milklifeId, milklifeLabel: 'Indonesia vs Bhutan',
  });
});

test('slugifies names for readable config URLs', () => {
  assert.equal(slugify(' Atlético Madrid '), 'atletico-madrid');
  assert.equal(slugify('Fifa Match Day · Semi Final · Women\'s'), 'fifa-match-day-semi-final-women-s');
  assert.equal(slugify('---'), '');
});

test('builds the config path of a match from its WIB date, competition and teams', () => {
  assert.equal(matchPath(seedMatch, [seedMatch]), '/matches/25112026/afc-champions-league-two/persib-bandung-vs-fc-seoul');
  const late = { ...seedMatch, id: 'late', competition: '', kickoffAt: '2026-11-29T18:30:00.000Z', homeName: 'Atlético' };
  assert.equal(matchPath(late, [late]), '/matches/30112026/tanpa-kompetisi/atletico-vs-fc-seoul');
  assert.equal(matchPath({ ...seedMatch, homeName: '東京' }, []), '/matches/25112026/afc-champions-league-two/tim-vs-fc-seoul');
});

test('numbers twin matches in the order they were made', () => {
  const copy = { ...seedMatch, id: 'copy', kickoffAt: '2026-11-25T13:00:00.000Z' };
  const base = '/matches/25112026/afc-champions-league-two/persib-bandung-vs-fc-seoul';
  assert.equal(matchPath(copy, [seedMatch, copy]), `${base}-2`);
  assert.equal(matchPath(seedMatch, [seedMatch, copy]), base);
  const dated = [{ ...seedMatch, createdAt: '2026-11-27T00:00:00.000Z' }, { ...copy, createdAt: '2026-11-26T00:00:00.000Z' }];
  assert.equal(matchPath(dated[0], dated), `${base}-2`);
  assert.equal(matchPath(dated[1], dated), base);
  // A match missing from the list, such as one just saved, counts as the newest.
  assert.equal(matchPath({ ...seedMatch, id: 'new' }, [seedMatch]), `${base}-2`);
});

test('resolves a config path to the match it opens', () => {
  const other = { ...seedMatch, id: 'other', homeName: 'Indonesia', awayName: 'Bhutan', kickoffAt: '2026-11-29T12:30:00.000Z' };
  const list = [seedMatch, other];
  assert.deepEqual(resolveMatchPath(undefined, list, 'other'), { id: 'other' });
  assert.deepEqual(resolveMatchPath([], list, null), { id: seedMatch.id });
  assert.equal(resolveMatchPath([], [], null), 'new');
  assert.equal(resolveMatchPath(['baru'], list, null), 'new');
  assert.deepEqual(resolveMatchPath(matchPath(other, list).split('/').slice(2), list, null), { id: 'other' });
  assert.equal(resolveMatchPath(['29112026', 'x', 'indonesia-vs-bhutan'], list, null), null);
  assert.equal(resolveMatchPath(['baru', 'x'], list, null), null);
});

test('an ASEAN United FC match keeps its {tournament}/{match} ID', () => {
  const aseanId = 'asean-club-championship/d2cx60lkh9ghb52hcrm1ma2ok';
  const { value } = parseMatchInput({
    ...valid, scoreSource: 'asean', statsSource: 'asean', aseanMatchId: aseanId.toUpperCase(), aseanLabel: 'Lion City Sailors vs Persib',
  });
  assert.deepEqual([value.aseanMatchId, value.aseanLabel], [aseanId, 'Lion City Sailors vs Persib']);
  assert.equal(
    parseMatchInput({ ...valid, scoreSource: 'asean', aseanMatchId: 'https://example.com/x' }).errors.aseanMatchId,
    'Tempel URL halaman laga aseanutdfc.com.',
  );
  const picked = scheduleFromResult('asean', {
    id: aseanId, home: 'Lion City Sailors', away: 'Persib', kickoffAt: '2026-12-10T11:30:00.000Z', competition: 'Shopee Cup · Group B',
  });
  assert.deepEqual(
    [picked.date, picked.time, picked.competition, picked.aseanMatchId, picked.scoreSource, picked.statsSource],
    ['2026-12-10', '18:30', 'Shopee Cup · Group B', aseanId, 'asean', 'asean'],
  );
  assert.equal(publicMatch({ ...seedMatch, scoreSource: 'manual', statsSource: 'asean', aseanMatchId: aseanId }).asean, true);
});

test('BetsAPI picks fill the schedule and label, and only numeric event IDs can be stored', () => {
  const id = '13575567';
  for (const bad of ['123x', 'https://betsapi.com/r/13575567/Lion-City-v-Persib']) {
    assert.ok(parseMatchInput({ ...valid, scoreSource: 'betsapi', betsapiEventId: bad }).errors.betsapiEventId);
  }
  const picked = scheduleFromResult('betsapi', {
    id, home: 'Lion City', away: 'Persib', kickoffUtc: '2026-12-10T11:30:00.000Z', league: 'ASEAN Club Championship',
  });
  assert.deepEqual([picked.homeName, picked.awayName, picked.competition], ['Lion City', 'Persib', 'ASEAN Club Championship']);
  assert.deepEqual([picked.date, picked.time, picked.scoreSource, picked.statsSource], ['2026-12-10', '18:30', 'betsapi', 'betsapi']);
  const { value } = parseMatchInput({ ...valid, ...picked });
  assert.equal(value.betsapiEventId, id);
  assert.equal(value.betsapiLabel, 'Lion City vs Persib');
  assert.equal(publicMatch({ ...value, scoreSource: 'manual' }).betsapi, true);
  assert.ok(parseMatchInput({ ...valid, statsSource: 'betsapi' }).errors.statsSource);
  const unused = parseMatchInput({ ...picked, scoreSource: 'manual', statsSource: '' }).value;
  assert.deepEqual([unused.betsapiEventId, unused.betsapiLabel], [null, null]);
});

test('an I.League stats source keeps the ileague.id path with its capitals', () => {
  const id = 'BRI_SUPER_LEAGUE_2026-27/2026-12-14/PERSIB_BANDUNG/PSS_SLEMAN_';
  const { value } = parseMatchInput({
    ...valid, scoreSource: 'manual', statsSource: 'ileague', ileagueMatchId: id, ileagueLabel: 'PERSIB BANDUNG vs PSS SLEMAN',
  });
  assert.deepEqual([value.statsSource, value.ileagueMatchId, value.ileagueLabel], ['ileague', id, 'PERSIB BANDUNG vs PSS SLEMAN']);
  assert.equal(
    parseMatchInput({ ...valid, statsSource: 'ileague', ileagueMatchId: 'https://www.ileague.id/fixtures' }).errors.ileagueMatchId,
    'Tempel URL halaman laga ileague.id.',
  );
  assert.equal(parseMatchInput({ ...valid, scoreSource: 'ileague' }).errors.scoreSource, 'Pilih sumber skor.');
  const unused = parseMatchInput({ ...valid, statsSource: '', ileagueMatchId: id, ileagueLabel: 'x' }).value;
  assert.deepEqual([unused.ileagueMatchId, unused.ileagueLabel], [null, null]);
});

test('the line-up source reuses the BetsAPI or ASEAN match picked for score or stats', () => {
  const aseanId = 'asean-club-championship/d34y19ave05569ypdwt2gsyl0';
  const jdt = { ...valid, scoreSource: 'betsapi', betsapiEventId: '12169692', statsSource: 'asean', aseanMatchId: aseanId };
  assert.equal(parseMatchInput({ ...jdt, lineupSource: 'asean' }).value.lineupSource, 'asean');
  assert.equal(parseMatchInput({ ...jdt, lineupSource: '' }).value.lineupSource, null);
  // Forms from before the line-up source read BetsAPI when score or stats use it.
  assert.equal(parseMatchInput(jdt).value.lineupSource, 'betsapi');
  assert.equal(parseMatchInput({ ...valid }).value.lineupSource, null);
  assert.equal(parseMatchInput({ ...valid, lineupSource: 'asean' }).errors.lineupSource, 'Pilih laga ASEAN United FC dulu di sumber skor atau statistik.');
  assert.equal(parseMatchInput({ ...valid, lineupSource: 'espn' }).errors.lineupSource, 'Pilih sumber lineup.');
  // An ID used only for the line-up is kept.
  const lineupOnly = parseMatchInput({ ...valid, scoreSource: 'manual', lineupSource: 'betsapi', betsapiEventId: '12169692', betsapiLabel: 'Persib vs JDT' }).value;
  assert.deepEqual([lineupOnly.betsapiEventId, lineupOnly.lineupSource], ['12169692', 'betsapi']);
  assert.equal(publicMatch({ ...seedMatch, lineupSource: 'asean' }).lineupSource, 'asean');
});

test('the line-up source can be the ileague.id match picked for stats', () => {
  const id = 'BRI_SUPER_LEAGUE_2026-27/2026-12-14/PERSIB_BANDUNG/PSS_SLEMAN_';
  const persib = { ...valid, scoreSource: 'betsapi', betsapiEventId: '12391490', statsSource: 'ileague', ileagueMatchId: id };
  assert.equal(parseMatchInput({ ...persib, lineupSource: 'ileague' }).value.lineupSource, 'ileague');
  assert.equal(parseMatchInput({ ...valid, lineupSource: 'ileague' }).errors.lineupSource, 'Pilih laga I.League dulu di sumber skor atau statistik.');
  const lineupOnly = parseMatchInput({ ...valid, scoreSource: 'manual', lineupSource: 'ileague', ileagueMatchId: id, ileagueLabel: 'PERSIB BANDUNG vs PSS SLEMAN' }).value;
  assert.deepEqual([lineupOnly.ileagueMatchId, lineupOnly.lineupSource], [id, 'ileague']);
});

test('the line-up source can be the MilkLife match picked for score or stats', () => {
  const id = '4bbc36d4-78ac-4e26-9638-b2d87c5cb625';
  const bhutan = { ...valid, scoreSource: 'milklife', milklifeMatchId: id, statsSource: 'milklife' };
  assert.equal(parseMatchInput({ ...bhutan, lineupSource: 'milklife' }).value.lineupSource, 'milklife');
  assert.equal(parseMatchInput({ ...valid, lineupSource: 'milklife' }).errors.lineupSource, 'Pilih laga MilkLife dulu di sumber skor atau statistik.');
  assert.equal(publicMatch({ ...seedMatch, lineupSource: 'milklife' }).lineupSource, 'milklife');
});

test('the standings source reuses the ASEAN, I.League or BetsAPI match picked for score or stats', () => {
  const aseanId = 'asean-club-championship/d34y19ave05569ypdwt2gsyl0';
  const ileagueId = 'BRI_SUPER_LEAGUE_2026-27/2026-12-14/PERSIB_BANDUNG/PSS_SLEMAN_';
  const jdt = { ...valid, scoreSource: 'betsapi', betsapiEventId: '12169692', statsSource: 'asean', aseanMatchId: aseanId };
  const pss = { ...valid, scoreSource: 'betsapi', betsapiEventId: '12391490', statsSource: 'ileague', ileagueMatchId: ileagueId };
  assert.equal(parseMatchInput({ ...jdt, standingsSource: 'betsapi' }).value.standingsSource, 'betsapi');
  assert.equal(parseMatchInput({ ...jdt, standingsSource: '' }).value.standingsSource, null);
  // Forms from before the standings source follow the official site of the stats, else BetsAPI.
  assert.equal(parseMatchInput(jdt).value.standingsSource, 'asean');
  assert.equal(parseMatchInput(pss).value.standingsSource, 'ileague');
  assert.equal(parseMatchInput({ ...valid, scoreSource: 'betsapi', betsapiEventId: '1' }).value.standingsSource, 'betsapi');
  assert.equal(parseMatchInput({ ...valid }).value.standingsSource, null);
  assert.equal(parseMatchInput({ ...valid, standingsSource: 'asean' }).errors.standingsSource, 'Pilih laga ASEAN United FC dulu di sumber skor atau statistik.');
  assert.equal(parseMatchInput({ ...valid, standingsSource: 'milklife' }).errors.standingsSource, 'Pilih sumber klasemen.');
  // An ID used only for the standings is kept.
  const only = parseMatchInput({ ...valid, scoreSource: 'manual', standingsSource: 'ileague', ileagueMatchId: ileagueId, ileagueLabel: 'x' }).value;
  assert.deepEqual([only.ileagueMatchId, only.standingsSource], [ileagueId, 'ileague']);
  assert.equal(publicMatch({ ...seedMatch, standingsSource: 'asean' }).standingsSource, 'asean');
  assert.deepEqual(
    [defaultStandingsSource(jdt), defaultStandingsSource(pss), defaultStandingsSource({ betsapiEventId: '1' }), defaultStandingsSource({})],
    ['asean', 'ileague', 'betsapi', null],
  );
});
