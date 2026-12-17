import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { seedMatch } from '../src/modules/config/lib/match.js';

const folder = 'src/db/migrations';

test('the directory imports the latest name once per Instagram without editing match snapshots', async () => {
  const db = drizzle({ client: new PGlite(), casing: 'snake_case' });
  await migrateUpTo(db, 15);
  await db.execute(sql`update matches set hosts = '[{"name":"Older","ig":"test"}]'`);
  await db.execute(sql`insert into matches (home_name, away_name, kickoff_at, hosts)
    values ('A', 'B', '2027-01-01', '[{"name":"Newer","ig":"Test"},{"name":"Other","ig":"other"}]')`);
  await migrate(db, { migrationsFolder: folder });
  assert.deepEqual((await db.execute(sql`select name, ig from hosts order by name`)).rows,
    [{ name: 'Newer', ig: 'Test' }, { name: 'Other', ig: 'other' }]);
  assert.deepEqual((await db.execute(sql`select hosts from matches order by kickoff_at limit 1`)).rows[0].hosts, [{ name: 'Older', ig: 'test' }]);
});

/** Applies only the first `count` migrations, like a database deployed before this change. */
async function migrateUpTo(db, count) {
  const dir = mkdtempSync(join(tmpdir(), 'skorina-migrations-'));
  const journal = JSON.parse(readFileSync(join(folder, 'meta/_journal.json'), 'utf8'));
  const entries = journal.entries.slice(0, count);
  mkdirSync(join(dir, 'meta'));
  writeFileSync(join(dir, 'meta/_journal.json'), JSON.stringify({ ...journal, entries }));
  for (const entry of entries) copyFileSync(join(folder, `${entry.tag}.sql`), join(dir, `${entry.tag}.sql`));
  await migrate(db, { migrationsFolder: dir });
}

test('upgrades the Persib scoreboard row to the seeded, active match', async () => {
  const db = drizzle({ client: new PGlite(), casing: 'snake_case' });
  await migrateUpTo(db, 2);
  await db.execute(sql`insert into scoreboards (match_date, mode, manual) values
    ('2026-11-25', 'manual', '{"home":3,"away":1,"status":"FT","minute":null}'),
    ('2026-09-16', 'auto', '{"home":0,"away":0,"status":"Scheduled","minute":null}')`);

  await migrate(db, { migrationsFolder: folder });

  const scores = (await db.execute(sql`select match_id, mode, manual from scoreboards`)).rows;
  assert.deepEqual(scores, [{ match_id: seedMatch.id, mode: 'manual', manual: { home: 3, away: 1, status: 'FT', minute: null } }]);
  const active = (await db.execute(sql`select match_id from active_match`)).rows;
  assert.deepEqual(active, [{ match_id: seedMatch.id }]);
  const [persib] = (await db.execute(sql`select home_name, kickoff_at from matches`)).rows;
  assert.equal(persib.home_name, 'Persib Bandung');
  assert.equal(new Date(persib.kickoff_at).toISOString(), seedMatch.kickoffAt);
});

test('a fresh database starts with Persib active', async () => {
  const db = drizzle({ client: new PGlite(), casing: 'snake_case' });
  await migrate(db, { migrationsFolder: folder });
  const rows = (await db.execute(sql`select match_id from active_match`)).rows;
  assert.deepEqual(rows, [{ match_id: seedMatch.id }]);
});

test('backfills score and stats sources from the provider IDs', async () => {
  const db = drizzle({ client: new PGlite(), casing: 'snake_case' });
  await migrateUpTo(db, 5);
  await db.execute(sql`insert into matches (home_name, away_name, kickoff_at) values ('Indonesia', 'Bhutan', now())`);

  await migrate(db, { migrationsFolder: folder });

  const rows = (await db.execute(sql`select home_name, score_source, stats_source, milklife_match_id from matches order by home_name`)).rows;
  assert.deepEqual(rows, [
    { home_name: 'Indonesia', score_source: 'manual', stats_source: null, milklife_match_id: null },
    { home_name: 'Persib Bandung', score_source: 'sportapi', stats_source: 'espn', milklife_match_id: null },
  ]);
});

test('adds empty hosts and team logos that go with their match', async () => {
  const db = drizzle({ client: new PGlite(), casing: 'snake_case' });
  await migrateUpTo(db, 7);
  await db.execute(sql`insert into matches (home_name, away_name, kickoff_at) values ('Lion City Sailors', 'Persib', now())`);

  await migrate(db, { migrationsFolder: folder });

  const hosts = (await db.execute(sql`select hosts from matches`)).rows;
  assert.deepEqual(hosts, [{ hosts: [] }, { hosts: [] }]);

  const [lion] = (await db.execute(sql`select id from matches where home_name = 'Lion City Sailors'`)).rows;
  const logo = (side) => sql`insert into match_logos (match_id, side, content, content_type)
    values (${lion.id}, ${side}, '\\x89'::bytea, 'image/png')`;
  await db.execute(logo('home'));
  await db.execute(logo('away'));
  await assert.rejects(db.execute(logo('home')));

  await db.execute(sql`delete from matches where id = ${lion.id}`);
  const left = (await db.execute(sql`select count(*)::int as n from match_logos`)).rows;
  assert.deepEqual(left, [{ n: 0 }]);
});

test('adds channel-wide site images to a live-reaction database', async () => {
  const db = drizzle({ client: new PGlite(), casing: 'snake_case' });
  await migrateUpTo(db, 8);
  await migrate(db, { migrationsFolder: folder });

  assert.deepEqual((await db.execute(sql`select key from site_images`)).rows, []);
  const insert = sql`insert into site_images (key, content, content_type)
    values ('saweria', decode('89', 'hex'), 'image/png') returning key, updated_at`;
  const [image] = (await db.execute(insert)).rows;
  assert.equal(image.key, 'saweria');
  assert.ok(image.updated_at);
  await assert.rejects(db.execute(insert));
});

test('backfills the line-up source from the BetsAPI event ID', async () => {
  const db = drizzle({ client: new PGlite(), casing: 'snake_case' });
  await migrateUpTo(db, 12);
  await db.execute(sql`insert into matches (home_name, away_name, kickoff_at, betsapi_event_id) values ('Persib', 'JDT', now(), '12169692')`);

  await migrate(db, { migrationsFolder: folder });

  const rows = (await db.execute(sql`select home_name, lineup_source from matches order by home_name`)).rows;
  assert.deepEqual(rows, [{ home_name: 'Persib', lineup_source: 'betsapi' }, { home_name: 'Persib Bandung', lineup_source: null }]);
});

test('backfills the standings source from the stats site, else the BetsAPI event', async () => {
  const db = drizzle({ client: new PGlite(), casing: 'snake_case' });
  await migrateUpTo(db, 17);
  await db.execute(sql`insert into matches (home_name, away_name, kickoff_at, stats_source, asean_match_id, betsapi_event_id, ileague_match_id) values
    ('A', 'x', now(), 'asean', 'asean-club-championship/m1', '1', null),
    ('B', 'x', now(), 'ileague', null, '2', 'BRI_SUPER_LEAGUE_2026-27/2026-12-14/A/B'),
    ('C', 'x', now(), 'betsapi', null, '3', null),
    ('D', 'x', now(), null, null, null, null)`);

  await migrate(db, { migrationsFolder: folder });

  const rows = (await db.execute(sql`select standings_source from matches where away_name = 'x' order by home_name`)).rows;
  assert.deepEqual(rows.map((row) => row.standings_source), ['asean', 'ileague', 'betsapi', null]);
});
