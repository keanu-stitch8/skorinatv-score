import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { layersFor } from '../src/modules/stats/lib/catalog.js';
import {
  ileagueMatchId, ileagueUrl, isIleagueMatchId, parseIleagueDetails, parseIleagueStats,
} from '../src/modules/stats/mappers/ileague-page.js';
import { mapIleagueStats } from '../src/modules/stats/mappers/ileague-stats.js';

const page = (name) => readFileSync(`test/fixtures/ileague-${name}.html`, 'utf8');
const live = page('persib-pss-live');
const ft = page('persib-pss-ft');
const pre = page('arema-persib-pre');
const home = page('home');
const persibId = 'BRI_SUPER_LEAGUE_2026-27/2026-12-14/PERSIB_BANDUNG/PSS_SLEMAN_';

test('reads the I.League match ID from a pasted URL or the ID itself', () => {
  assert.equal(ileagueMatchId(`https://www.ileague.id/result/detail/${persibId}`), persibId);
  assert.equal(ileagueMatchId(` http://ileague.id/result/detail/${persibId}/?tab=1 `), persibId);
  assert.equal(ileagueMatchId(persibId), persibId);
  assert.equal(ileagueMatchId(`/result/detail/${persibId}#stats`), persibId);
  for (const bad of ['', 'https://example.com/result/detail/' + persibId, 'BRI/14-12-2026/A/B', 'https://www.ileague.id/fixtures/index/BRI_SUPER_LEAGUE_2026-27']) {
    assert.equal(ileagueMatchId(bad), null, bad);
  }
  assert.equal(isIleagueMatchId(persibId), true);
  assert.equal(isIleagueMatchId(persibId.toLowerCase()), true);
  assert.equal(isIleagueMatchId('x/2026-12-14/a'), false);
  assert.equal(ileagueUrl(persibId), `https://www.ileague.id/result/detail/${persibId}`);
});

test('parses the match stats block in DOM order, home first', () => {
  const rows = parseIleagueStats(ft);
  assert.equal(rows.size, 12);
  assert.deepEqual(rows.get('Penguasaan bola %'), { home: 58, away: 42 });
  assert.deepEqual(rows.get('Pelanggaran'), { home: 12, away: 5 });
  assert.deepEqual(rows.get('Offside'), { home: 1, away: 1 });
  assert.deepEqual(rows.get('Umpan sukses'), { home: 516, away: 370 });
  assert.deepEqual(parseIleagueStats(live).get('Pelanggaran'), { home: 9, away: 4 });
});

test('an upcoming match has the labels without values, and a page that is not a match is null', () => {
  const rows = parseIleagueStats(pre);
  assert.equal(rows.size, 12);
  assert.deepEqual(rows.get('Offside'), { home: null, away: null });
  assert.equal(parseIleagueStats(home), null);
  assert.equal(parseIleagueStats(''), null);
});

test('parses teams, competition and the WIB kickoff', () => {
  assert.deepEqual(parseIleagueDetails(ft, persibId), {
    home: 'PERSIB BANDUNG', away: 'PSS SLEMAN', competition: 'BRI SUPER LEAGUE 2026-27', kickoffAt: '2026-12-14T12:00:00.000Z',
  });
  const arema = parseIleagueDetails(pre, 'BRI_SUPER_LEAGUE_2026-27/2026-12-20/AREMA_FC/PERSIB_BANDUNG');
  assert.deepEqual([arema.home, arema.away, arema.kickoffAt], ['AREMA FC', 'PERSIB BANDUNG', '2026-12-20T08:30:00.000Z']);
  assert.equal(parseIleagueDetails(home, persibId), null);
});

test('maps I.League stats to catalog layers, with pass totals and accuracy', () => {
  assert.deepEqual(layersFor('ileague').map((entry) => entry.layer), [
    'PenguasaanBola', 'Tembakan', 'TepatSasaran', 'AkurasiTembakan', 'SepakPojok', 'Offside', 'Pelanggaran',
    'KartuKuning', 'KartuMerah', 'Umpan', 'UmpanSukses', 'UmpanGagal', 'AkurasiUmpan', 'TekelSukses',
  ]);
  const stats = mapIleagueStats(parseIleagueStats(ft));
  assert.deepEqual([stats.home.Pelanggaran, stats.away.Pelanggaran], [12, 5]);
  assert.deepEqual([stats.home.Tembakan, stats.away.Tembakan], [16, 9]);
  assert.deepEqual([stats.home.TepatSasaran, stats.away.TepatSasaran], [10, 2]);
  assert.deepEqual([stats.home.Umpan, stats.away.Umpan], [571, 417]);
  // 516 / 571 and 370 / 417.
  assert.deepEqual([stats.home.AkurasiUmpan, stats.away.AkurasiUmpan], [90, 89]);
  assert.deepEqual([stats.home.PenguasaanBola, stats.away.PenguasaanBola], [58, 42]);
  assert.equal(stats.away.KartuMerah, 1);
});

test('before kickoff every I.League value is null', () => {
  const stats = mapIleagueStats(parseIleagueStats(pre));
  assert.ok(Object.values(stats.home).every((value) => value === null));
  assert.ok(Object.values(stats.away).every((value) => value === null));
  assert.equal(mapIleagueStats(null), null);
});
