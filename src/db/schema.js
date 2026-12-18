import { sql } from 'drizzle-orm';
import { boolean, customType, integer, jsonb, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';

const bytea = customType({ dataType: () => 'bytea' });

/** Reusable profiles. Matches keep their own snapshots so a profile edit never changes a broadcast. */
export const hosts = pgTable('hosts', {
  id: uuid().primaryKey().defaultRandom(),
  name: text().notNull(),
  ig: text().notNull(),
}, (table) => [uniqueIndex('hosts_ig_unique').on(sql`lower(${table.ig})`)]);

/** One row per configured match. Score and stats each pick a provider; its ID must be set when picked. */
export const matches = pgTable('matches', {
  id: uuid().primaryKey().defaultRandom(),
  homeName: text().notNull(),
  awayName: text().notNull(),
  homeColor: text().notNull().default('#2F6BFF'),
  awayColor: text().notNull().default('#E5364D'),
  competition: text().notNull().default(''),
  kickoffAt: timestamp({ withTimezone: true }).notNull(),
  sportapiFixtureId: text(),
  sportapiLabel: text(),
  espnEventId: text(),
  espnLabel: text(),
  milklifeMatchId: text(),
  milklifeLabel: text(),
  /** `{tournament}/{match}` of an aseanutdfc.com match page */
  aseanMatchId: text(),
  aseanLabel: text(),
  betsapiEventId: text(),
  betsapiLabel: text(),
  /** `{competition}/{YYYY-MM-DD}/{home}/{away}` of an ileague.id match page (stats only) */
  ileagueMatchId: text(),
  ileagueLabel: text(),
  /** manual | sportapi | espn | milklife | asean | betsapi */
  scoreSource: text().notNull().default('manual'),
  /** espn | milklife | asean | betsapi | ileague, or null for no stats */
  statsSource: text(),
  /** betsapi | asean | ileague, or null for no line-up. Reuses the ID picked for score or stats. */
  lineupSource: text(),
  /** asean | ileague | betsapi, or null for no standings. Reuses the ID picked for score or stats. */
  standingsSource: text(),
  /** Live reaction hosts in order, `[{name, ig}]`, at most 4. IG without "@". */
  hosts: jsonb().notNull().default([]),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

/** Kept apart from `matches` so listing matches never loads image bytes. One per match and graphic. */
export const matchArtwork = pgTable('match_artwork', {
  matchId: uuid().notNull().references(() => matches.id, { onDelete: 'cascade' }),
  /** stats | score | lineup | reaction-3 | reaction-4 */
  kind: text().notNull().default('stats'),
  content: bytea().notNull(),
  contentType: text().notNull(),
  width: integer().notNull(),
  height: integer().notNull(),
  /** Reaction artwork: { boxes: [{x, y, width, height}] } in 3840×2160 pixels. */
  meta: jsonb(),
  updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
}, (table) => [primaryKey({ columns: [table.matchId, table.kind] })]);

/** Team crests for every output, one per side. Kept apart from `matches` like the artwork. */
export const matchLogos = pgTable('match_logos', {
  matchId: uuid().notNull().references(() => matches.id, { onDelete: 'cascade' }),
  /** home | away */
  side: text().notNull(),
  content: bytea().notNull(),
  contentType: text().notNull(),
  updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
}, (table) => [primaryKey({ columns: [table.matchId, table.side] })]);

/** Channel-wide images shared by all matches. */
export const siteImages = pgTable('site_images', {
  key: text().primaryKey(),
  content: bytea().notNull(),
  contentType: text().notNull(),
  /** Reaction artwork: { boxes: [{x, y, width, height}] } in 3840×2160 pixels. */
  meta: jsonb(),
  updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

/** Single row (id = 1). RESTRICT keeps the active match from being deleted. */
export const activeMatch = pgTable('active_match', {
  id: integer().primaryKey().default(1),
  matchId: uuid().notNull().references(() => matches.id, { onDelete: 'restrict' }),
});

/** One row per match. Feed columns belong to the poller, `mode` and `manual` to the operator. */
export const scoreboards = pgTable('scoreboards', {
  matchId: uuid().primaryKey().references(() => matches.id, { onDelete: 'cascade' }),
  instance: uuid().notNull().defaultRandom(),
  revision: integer().notNull().default(0),
  polling: boolean().notNull().default(true),
  mode: text().notNull().default('auto'),
  manual: jsonb().notNull().default({ home: 0, away: 0, status: 'Scheduled', minute: null }),
  live: jsonb(),
  fixtureId: text(),
  checkedAt: timestamp({ withTimezone: true }),
  finished: boolean().notNull().default(false),
  /** When the current fixture was first read as over. It is checked again until an hour after that. */
  finishedAt: timestamp({ withTimezone: true }),
  nextCheckAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  error: text(),
  quota: jsonb(),
  updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

/**
 * Final stats, line-up and standings of a match (and `standings-before`, both teams' matches played before full-time). `finished_at` is when a read first saw the match over; an hour later the last
 * read is saved (`saved_at`, `data`) and the source is no longer asked. `source_key` is `{source}:{id}`: a record of
 * another source or match ID does not count.
 */
export const matchFinals = pgTable('match_finals', {
  matchId: uuid().notNull().references(() => matches.id, { onDelete: 'cascade' }),
  /** stats | lineup | standings | standings-before */
  kind: text().notNull(),
  sourceKey: text().notNull(),
  finishedAt: timestamp({ withTimezone: true }).notNull(),
  data: jsonb(),
  savedAt: timestamp({ withTimezone: true }),
}, (table) => [primaryKey({ columns: [table.matchId, table.kind] })]);

/** Settings shared by every match, one JSON value per key (`polling`). */
export const settings = pgTable('settings', {
  key: text().primaryKey(),
  value: jsonb().notNull(),
  updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});
