import { and, asc, eq, getTableColumns, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { activeMatch, hosts as profiles, matchArtwork, matchLogos, matches, settings, siteImages } from '../../../db/schema.js';
import { addedHosts } from '../lib/hosts.js';

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isUuid = (id) => typeof id === 'string' && uuidPattern.test(id);
const homeLogo = alias(matchLogos, 'home_logo');
const awayLogo = alias(matchLogos, 'away_logo');
const statsArtwork = alias(matchArtwork, 'stats_artwork');
const scoreArtwork = alias(matchArtwork, 'score_artwork');
const lineupArtwork = alias(matchArtwork, 'lineup_artwork');
const columns = {
  ...getTableColumns(matches),
  artworkUpdatedAt: statsArtwork.updatedAt,
  scoreArtworkUpdatedAt: scoreArtwork.updatedAt,
  lineupArtworkUpdatedAt: lineupArtwork.updatedAt,
  homeLogoUpdatedAt: homeLogo.updatedAt,
  awayLogoUpdatedAt: awayLogo.updatedAt,
};

function toMatch(row) {
  return {
    id: row.id,
    homeName: row.homeName,
    awayName: row.awayName,
    homeColor: row.homeColor,
    awayColor: row.awayColor,
    competition: row.competition,
    kickoffAt: row.kickoffAt.toISOString(),
    sportapiFixtureId: row.sportapiFixtureId,
    sportapiLabel: row.sportapiLabel,
    espnEventId: row.espnEventId,
    espnLabel: row.espnLabel,
    milklifeMatchId: row.milklifeMatchId,
    milklifeLabel: row.milklifeLabel,
    aseanMatchId: row.aseanMatchId,
    aseanLabel: row.aseanLabel,
    betsapiEventId: row.betsapiEventId,
    betsapiLabel: row.betsapiLabel,
    ileagueMatchId: row.ileagueMatchId,
    ileagueLabel: row.ileagueLabel,
    scoreSource: row.scoreSource,
    statsSource: row.statsSource,
    lineupSource: row.lineupSource,
    standingsSource: row.standingsSource,
    hosts: row.hosts,
    artworkUpdatedAt: row.artworkUpdatedAt?.toISOString() ?? null,
    scoreArtworkUpdatedAt: row.scoreArtworkUpdatedAt?.toISOString() ?? null,
    lineupArtworkUpdatedAt: row.lineupArtworkUpdatedAt?.toISOString() ?? null,
    homeLogoUpdatedAt: row.homeLogoUpdatedAt?.toISOString() ?? null,
    awayLogoUpdatedAt: row.awayLogoUpdatedAt?.toISOString() ?? null,
  };
}

function toRow(value) {
  return { ...value, kickoffAt: new Date(value.kickoffAt) };
}

function imageInfo(row) {
  return row ? { updatedAt: row.updatedAt.toISOString(), meta: row.meta } : null;
}

/** Matches, the active match, artwork and team logos in Postgres. `db` is a Drizzle handle (node-postgres or PGlite). */
export function createPostgresConfigStore(db) {
  const select = () => db.select(columns).from(matches)
    .leftJoin(statsArtwork, and(eq(statsArtwork.matchId, matches.id), eq(statsArtwork.kind, 'stats')))
    .leftJoin(scoreArtwork, and(eq(scoreArtwork.matchId, matches.id), eq(scoreArtwork.kind, 'score')))
    .leftJoin(lineupArtwork, and(eq(lineupArtwork.matchId, matches.id), eq(lineupArtwork.kind, 'lineup')))
    .leftJoin(homeLogo, and(eq(homeLogo.matchId, matches.id), eq(homeLogo.side, 'home')))
    .leftJoin(awayLogo, and(eq(awayLogo.matchId, matches.id), eq(awayLogo.side, 'away')));

  async function get(id) {
    if (!isUuid(id)) return null;
    const [row] = await select().where(eq(matches.id, id));
    return row ? toMatch(row) : null;
  }

  return {
    async list() {
      return (await select().orderBy(asc(matches.kickoffAt), asc(matches.createdAt))).map(toMatch);
    },

    get,

    async activeId() {
      const [row] = await db.select().from(activeMatch).where(eq(activeMatch.id, 1));
      return row?.matchId ?? null;
    },

    async create(value) {
      const [row] = await db.insert(matches).values(toRow(value)).returning({ id: matches.id });
      return get(row.id);
    },

    async update(id, value) {
      if (!isUuid(id)) return null;
      const rows = await db.update(matches).set({ ...toRow(value), updatedAt: new Date() })
        .where(eq(matches.id, id)).returning({ id: matches.id });
      return rows.length ? get(id) : null;
    },

    /** The row lock on active_match stops a concurrent switch from deleting the match that just became active. */
    async remove(id) {
      if (!isUuid(id)) return null;
      return db.transaction(async (tx) => {
        const [active] = await tx.select().from(activeMatch).where(eq(activeMatch.id, 1)).for('update');
        if (active?.matchId === id) return { error: 'Pilih laga lain sebagai aktif dulu.' };
        const rows = await tx.delete(matches).where(eq(matches.id, id)).returning({ id: matches.id });
        return rows.length ? { ok: true } : null;
      });
    },

    async setActive(id) {
      if (!(await get(id))) return null;
      await db.insert(activeMatch).values({ id: 1, matchId: id })
        .onConflictDoUpdate({ target: activeMatch.id, set: { matchId: id } });
      return { ok: true };
    },

    async artworkInfo(id, kind = 'stats') {
      if (!isUuid(id)) return null;
      const [row] = await db.select({ updatedAt: matchArtwork.updatedAt, meta: matchArtwork.meta })
        .from(matchArtwork).where(and(eq(matchArtwork.matchId, id), eq(matchArtwork.kind, kind)));
      return imageInfo(row);
    },

    async artwork(id, kind = 'stats') {
      if (!isUuid(id)) return null;
      const [row] = await db.select().from(matchArtwork).where(and(eq(matchArtwork.matchId, id), eq(matchArtwork.kind, kind)));
      return row
        ? { content: new Uint8Array(row.content), contentType: row.contentType, ...imageInfo(row) }
        : null;
    },

    async saveArtwork(id, art, kind = 'stats') {
      if (!(await get(id))) return null;
      const values = {
        matchId: id, kind, content: Buffer.from(art.content), contentType: art.contentType,
        width: art.width, height: art.height, meta: art.meta ?? null, updatedAt: new Date(),
      };
      await db.insert(matchArtwork).values(values)
        .onConflictDoUpdate({ target: [matchArtwork.matchId, matchArtwork.kind], set: values });
      return get(id);
    },

    async removeArtwork(id, kind = 'stats') {
      if (!isUuid(id)) return null;
      await db.delete(matchArtwork).where(and(eq(matchArtwork.matchId, id), eq(matchArtwork.kind, kind)));
      return get(id);
    },

    async saveHosts(id, hosts) {
      if (!isUuid(id)) return null;
      const saved = await db.transaction(async (tx) => {
        const [match] = await tx.select({ hosts: matches.hosts }).from(matches).where(eq(matches.id, id)).for('update');
        if (!match) return false;
        const additions = addedHosts(match.hosts, hosts);
        if (additions.length) await tx.insert(profiles).values(additions).onConflictDoNothing();
        await tx.update(matches).set({ hosts, updatedAt: new Date() }).where(eq(matches.id, id));
        return true;
      });
      return saved ? get(id) : null;
    },

    async listHosts() {
      return db.select().from(profiles);
    },

    async saveHost(id, value) {
      if (id !== null && !isUuid(id)) return null;
      try {
        const [profile] = id
          ? await db.update(profiles).set(value).where(eq(profiles.id, id)).returning()
          : await db.insert(profiles).values(value).returning();
        return profile ?? null;
      } catch (error) {
        if ((error.cause ?? error).constraint === 'hosts_ig_unique') return { conflict: true };
        throw error;
      }
    },

    async removeHost(id) {
      if (!isUuid(id)) return null;
      const rows = await db.delete(profiles).where(eq(profiles.id, id)).returning({ id: profiles.id });
      return rows.length ? { ok: true } : null;
    },

    async logo(id, side) {
      if (!isUuid(id)) return null;
      const [row] = await db.select().from(matchLogos).where(and(eq(matchLogos.matchId, id), eq(matchLogos.side, side)));
      return row
        ? { content: new Uint8Array(row.content), contentType: row.contentType, updatedAt: row.updatedAt.toISOString() }
        : null;
    },

    async saveLogo(id, side, image) {
      if (!(await get(id))) return null;
      const values = { matchId: id, side, content: Buffer.from(image.content), contentType: image.contentType, updatedAt: new Date() };
      await db.insert(matchLogos).values(values)
        .onConflictDoUpdate({ target: [matchLogos.matchId, matchLogos.side], set: values });
      return get(id);
    },

    async removeLogo(id, side) {
      if (!isUuid(id)) return null;
      await db.delete(matchLogos).where(and(eq(matchLogos.matchId, id), eq(matchLogos.side, side)));
      return get(id);
    },

    async siteImageInfo(key) {
      const [row] = await db.select({ updatedAt: siteImages.updatedAt, meta: siteImages.meta }).from(siteImages).where(eq(siteImages.key, key));
      return imageInfo(row);
    },

    async siteImage(key) {
      const [row] = await db.select().from(siteImages).where(eq(siteImages.key, key));
      return row
        ? { content: new Uint8Array(row.content), contentType: row.contentType, ...imageInfo(row) }
        : null;
    },

    async saveSiteImage(key, image) {
      const content = Buffer.from(image.content);
      const { contentType, meta = null } = image;
      const [row] = await db.insert(siteImages).values({ key, content, contentType, meta })
        .onConflictDoUpdate({
          target: siteImages.key,
          set: {
            content,
            contentType,
            meta,
            // Replacing an image twice in the same millisecond must still change its cache URL.
            updatedAt: sql`greatest(excluded.updated_at, ${siteImages.updatedAt} + interval '1 millisecond')`,
          },
        })
        .returning({ updatedAt: siteImages.updatedAt, meta: siteImages.meta });
      return imageInfo(row);
    },

    async removeSiteImage(key) {
      await db.delete(siteImages).where(eq(siteImages.key, key));
    },

    /** A global setting's JSON value, or null. */
    async setting(key) {
      const [row] = await db.select({ value: settings.value }).from(settings).where(eq(settings.key, key));
      return row?.value ?? null;
    },

    async saveSetting(key, value) {
      await db.insert(settings).values({ key, value })
        .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: new Date() } });
      return value;
    },
  };
}
