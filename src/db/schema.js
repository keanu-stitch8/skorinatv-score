import { boolean, customType, integer, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

const bytea = customType({ dataType: () => 'bytea' });

/** One row per configured match. API IDs are optional; without them the match runs manually. */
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
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

/** Kept apart from `matches` so listing matches never loads image bytes. */
export const matchArtwork = pgTable('match_artwork', {
  matchId: uuid().primaryKey().references(() => matches.id, { onDelete: 'cascade' }),
  content: bytea().notNull(),
  contentType: text().notNull(),
  width: integer().notNull(),
  height: integer().notNull(),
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
  nextCheckAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  error: text(),
  remaining: integer(),
  quotaLimit: integer(),
  updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});
