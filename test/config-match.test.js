import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  kickoffLabel, kickoffParts, matchTitle, parseMatchInput, publicMatch, seedMatch, shortKickoff,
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
  });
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
  assert.equal(shortKickoff('2026-12-02T12:00:00.000Z'), '02/12');
});

test('public match carries what the outputs need', () => {
  const match = {
    id: 'm1', homeName: 'A', awayName: 'B', homeColor: '#111111', awayColor: '#222222', competition: 'C',
    kickoffAt: '2026-11-29T12:00:00.000Z', sportapiFixtureId: '1', sportapiLabel: 'A vs B', espnEventId: null,
    espnLabel: null, artworkUpdatedAt: '2026-11-26T10:00:00.000Z',
  };
  assert.deepEqual(publicMatch(match), {
    id: 'm1', homeName: 'A', awayName: 'B', homeColor: '#111111', awayColor: '#222222', competition: 'C',
    kickoffAt: match.kickoffAt, kickoffLabel: '29 November 2026 · 19.00 WIB', sportapi: true, espn: false,
    artworkUrl: `/api/config/matches/m1/artwork?v=${Date.parse(match.artworkUpdatedAt)}`,
  });
  assert.equal(publicMatch({ ...match, artworkUpdatedAt: null }).artworkUrl, null);
  assert.equal(publicMatch(null), null);
  assert.equal(matchTitle(match), 'A vs B');
});

test('seed is the Persib match that the migration inserts', () => {
  assert.equal(seedMatch.id, '00000000-0000-4000-8000-000000002511');
  assert.equal(kickoffLabel(seedMatch.kickoffAt), '25 November 2026 · 19.15 WIB');
  assert.equal(seedMatch.sportapiFixtureId, '18612737');
  assert.equal(seedMatch.espnEventId, '401912753');
});
