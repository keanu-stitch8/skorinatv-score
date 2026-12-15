import { kickoffParts } from '../lib/match.js';
import { rankByTeams } from '../lib/team-match.js';
import { text } from '../../score/mappers/asean-page.js';

/**
 * Fixture lists of the official sites, for finding a match by date and teams instead of pasting its URL:
 * one ileague.id week (`/fixtures/index/{competition}[/{week}]`) and the whole tournament on aseanutdfc.com
 * (`/{tournament}/matches`). Results have the shape of the single-match lookups: `{id, home, away, competition,
 * kickoffAt}`, plus the WIB `date`.
 */

/** "BRI_SUPER_LEAGUE_2026-27" → "BRI Super League 2026-27". Short words stay in capitals. */
function competitionName(code) {
  return code.split('_').map((word) => (word.length <= 3 || /\d/.test(word) ? word : word[0] + word.slice(1).toLowerCase())).join(' ');
}

const ileagueRow = /<a class="table-row"\s+href="https:\/\/www\.ileague\.id\/result\/detail\/([^"]+)">([\s\S]*?)<\/a>/g;

/**
 * One ileague.id fixtures page: its matches, the competition code, and the previous and next week numbers (from
 * the page's arrow buttons; null on the first or last week). A played match shows its score instead of the kickoff,
 * so its `kickoffAt` is null.
 * @returns {{competition: string | null, prev: number | null, next: number | null,
 *   matches: Array<{id: string, date: string, home: string, away: string, competition: string, kickoffAt: string | null}>}}
 */
export function parseIleagueFixtures(html) {
  const page = String(html ?? '');
  const matches = [];
  for (const [, id, row] of page.matchAll(ileagueRow)) {
    const [code, date] = id.split('/');
    const teams = [...row.matchAll(/<b>([\s\S]*?)<\/b>/g)].map(([, name]) => text(name));
    if (teams.length < 2 || matches.some((match) => match.id === id)) continue;
    const time = /<span class="badge[^"]*"[^>]*>\s*(\d{2}):(\d{2})\s*<\/span>/.exec(row);
    matches.push({
      id,
      date,
      home: teams[0],
      away: teams[1],
      competition: competitionName(code),
      kickoffAt: time ? new Date(`${date}T${time[1]}:${time[2]}:00+07:00`).toISOString() : null,
    });
  }
  // The arrow buttons: `fa-caret-left` to the previous week, `fa-caret-right` to the next.
  const week = (side) => {
    const found = new RegExp(`fixtures/index/[A-Za-z0-9_.-]+/(\\d+)" class="btn btn-dark" role="button"><i\\s+class="fa fa-caret-${side}"`).exec(page);
    return found ? Number(found[1]) : null;
  };
  const competition = /fixtures\/index\/([A-Za-z0-9_.-]+?)(?:\/\d+)?" class="btn btn-dark"/.exec(page)?.[1]
    ?? matches[0]?.id.split('/')[0] ?? null;
  return { competition, prev: week('left'), next: week('right'), matches };
}

const months = { Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06', Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12' };

/**
 * Every match card of an aseanutdfc.com `/{tournament}/matches` page. A card still to play has its kickoff in a
 * `<time datetime>`; a played one only sits under its day's heading ("Sep 11 2026").
 * @returns {Array<{id: string, date: string, home: string, away: string, competition: string, kickoffAt: string | null}>}
 */
export function parseAseanMatches(html, tournament) {
  const page = String(html ?? '');
  const matches = [];
  for (const [, section] of page.matchAll(/<div id="scroll-\d+" class="mn-dt-part">([\s\S]*?)(?=<div id="scroll-\d+" class="mn-dt-part">|$)/g)) {
    const heading = /<h3>([A-Z][a-z]{2}) (\d{2}) (\d{4})<\/h3>/.exec(section);
    const day = heading && months[heading[1]] ? `${heading[3]}-${months[heading[1]]}-${heading[2]}` : null;
    for (const card of section.split('class="match-card-box"').slice(1)) {
      const match = /\/match\/([a-z0-9]{10,40})\/details/.exec(card)?.[1];
      const teams = [...card.matchAll(/<div class="flag-nd-name">[\s\S]*?<h4>([\s\S]*?)<\/h4>/g)].map(([, name]) => text(name));
      if (!match || teams.length < 2) continue;
      const kickoff = /datetime="([^"]+)"/.exec(card)?.[1];
      const kickoffAt = kickoff && !Number.isNaN(Date.parse(kickoff)) ? new Date(kickoff).toISOString() : null;
      const date = kickoffAt ? kickoffParts(kickoffAt).date : day;
      if (!date) continue;
      matches.push({
        id: `${tournament}/${match}`,
        date,
        home: teams[0],
        away: teams[1],
        competition: text(/<div class="grp-dtl">([\s\S]*?)<\/div>/.exec(card)?.[1]),
        kickoffAt,
      });
    }
  }
  return matches;
}

/** The matches on one WIB day (YYYY-MM-DD), those sharing words with the form's team names first. */
export function matchesOn(matches, date, home, away) {
  return rankByTeams(matches.filter((match) => match.date === date), home, away);
}
