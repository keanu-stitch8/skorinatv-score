import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fetchBetsTable } from '../src/modules/score/api/betsapi.js';

const acc = JSON.parse(readFileSync('test/fixtures/betsapi-table-acc-26-27.json', 'utf8')).results;
const league = JSON.parse(readFileSync('test/fixtures/betsapi-table-super-league-26-27.json', 'utf8')).results;

test('fetchBetsTable asks v2 league/table and returns its results', async (t) => {
  process.env.BETSAPI_TOKEN = 'fixture-only';
  delete globalThis[Symbol.for('skorina-tv.betsapi')];
  let reply = () => Response.json({ success: 1, results: acc });
  t.mock.method(globalThis, 'fetch', async (url) => {
    assert.equal(new URL(url).pathname, '/v2/league/table');
    assert.equal(new URL(url).searchParams.get('league_id'), '38026');
    return reply();
  });
  const ok = await fetchBetsTable('38026');
  assert.equal(ok.ok, true);
  assert.equal(ok.results.overall.tables.length, 2);
  reply = () => Response.json({ success: 1, results: [] });
  assert.equal((await fetchBetsTable('38026')).ok, false);
});
