import { and, eq } from 'drizzle-orm';
import { matchFinals } from '../../../db/schema.js';

const toRecord = (row) => (row
  ? { sourceKey: row.sourceKey, finishedAt: row.finishedAt.toISOString(), data: row.data ?? null, savedAt: row.savedAt?.toISOString() ?? null }
  : null);

/** Final stats and line-ups in Postgres, shared by every Vercel instance. `db` is a Drizzle handle. */
export function createPostgresFinalStore(db) {
  const where = (matchId, kind) => and(eq(matchFinals.matchId, matchId), eq(matchFinals.kind, kind));
  return {
    async get(matchId, kind) {
      const [row] = await db.select().from(matchFinals).where(where(matchId, kind));
      return toRecord(row);
    },
    /** Notes when the match was first seen over, for this source. Replaces a record of another source. */
    async mark(matchId, kind, sourceKey, at = new Date()) {
      const values = { sourceKey, finishedAt: at, data: null, savedAt: null };
      await db.insert(matchFinals).values({ matchId, kind, ...values })
        .onConflictDoUpdate({ target: [matchFinals.matchId, matchFinals.kind], set: values });
    },
    async save(matchId, kind, sourceKey, data, at = new Date()) {
      await db.update(matchFinals).set({ data, savedAt: at })
        .where(and(where(matchId, kind), eq(matchFinals.sourceKey, sourceKey)));
    },
    async clear(matchId, kind) {
      await db.delete(matchFinals).where(where(matchId, kind));
    },
  };
}
