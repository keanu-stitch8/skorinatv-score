import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { matchesOn, parseAseanMatches, parseIleagueFixtures } from '../src/modules/config/search/fixture-lists.js';

const ileagueWeek = readFileSync('test/fixtures/ileague-fixtures-week14.html', 'utf8');
const aseanMatches = readFileSync('test/fixtures/asean-matches-acc.html', 'utf8');

test('parseIleagueFixtures reads the matches of one week and the neighbouring weeks', () => {
  const { matches, prev, next, competition } = parseIleagueFixtures(ileagueWeek);
  assert.equal(competition, 'BRI_SUPER_LEAGUE_2026-27');
  assert.deepEqual([prev, next], [13, 15]);
  assert.equal(matches.length, 9);
  const persib = matches.find((match) => match.home === 'PERSIB BANDUNG');
  assert.deepEqual(persib, {
    id: 'BRI_SUPER_LEAGUE_2026-27/2026-12-14/PERSIB_BANDUNG/PSS_SLEMAN_',
    date: '2026-12-14',
    home: 'PERSIB BANDUNG',
    away: 'PSS SLEMAN',
    competition: 'BRI Super League 2026-27',
    // Played matches show "FT 4:2" instead of the kickoff time.
    kickoffAt: null,
  });
});

test('parseIleagueFixtures reads the WIB kickoff of a match still to play', () => {
  const html = readFileSync('test/fixtures/ileague-fixtures-week15.html', 'utf8');
  const { matches, prev, next } = parseIleagueFixtures(html);
  assert.deepEqual([prev, next], [14, 16]);
  const arema = matches.find((match) => match.id.endsWith('/AREMA_FC/PERSIB_BANDUNG'));
  // "15:30" WIB on 20 Dec.
  assert.equal(arema.kickoffAt, '2026-12-20T08:30:00.000Z');
});

test('parseAseanMatches reads every card with its kickoff or its day', () => {
  const matches = parseAseanMatches(aseanMatches, 'asean-club-championship');
  assert.equal(matches.length, 56);
  const jdt = matches.find((match) => match.id.endsWith('/d34y19ave05569ypdwt2gsyl0'));
  assert.deepEqual(jdt, {
    id: 'asean-club-championship/d34y19ave05569ypdwt2gsyl0',
    date: '2026-12-17',
    home: 'Persib',
    away: "Johor Darul Ta'zim",
    competition: 'Group B',
    kickoffAt: '2026-12-17T12:00:00.000Z',
  });
  // A played match has no <time>: the day comes from its section heading.
  const ezra = matches.find((match) => match.id.endsWith('/cugmlulkq3ei2bvawoz217z10'));
  assert.deepEqual([ezra.home, ezra.away, ezra.date, ezra.kickoffAt, ezra.competition], ['Ezra', 'Shan United', '2026-09-11', null, '1st Leg']);
});

test('matchesOn keeps one WIB day and ranks the form teams first', () => {
  const matches = parseAseanMatches(aseanMatches, 'asean-club-championship');
  const day = matchesOn(matches, '2026-12-17', 'Persib Bandung', 'Johor Darul Takzim');
  assert.ok(day.length >= 1);
  assert.ok(day.every((match) => match.date === '2026-12-17'));
  assert.equal(day[0].home, 'Persib');
  assert.equal(day[0].best, true);
});
