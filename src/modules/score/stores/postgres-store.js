import { and, eq, gt, lte, or, sql } from 'drizzle-orm';
import { scoreboards } from '../../../db/schema.js';
import { settleMsOf } from '../../config/lib/polling.js';
import { applyControl, emptyState, pollLeaseMs } from '../services/score-service.js';

function toState(row) {
  return {
    ...emptyState(),
    instance: row.instance,
    revision: row.revision,
    polling: row.polling,
    mode: row.mode === 'manual' ? 'manual' : 'auto',
    manual: row.manual,
    live: row.live,
    fixtureId: row.fixtureId,
    checkedAt: row.checkedAt?.toISOString() ?? null,
    finished: row.finished,
    finishedAt: row.finishedAt?.toISOString() ?? null,
    nextCheckAt: row.nextCheckAt.getTime(),
    error: row.error,
    quota: row.quota,
  };
}

/** Postgres store shared by every Vercel instance. `db` is a Drizzle handle (node-postgres or PGlite). */
export function createPostgresStore(db, matchId) {
  const where = eq(scoreboards.matchId, matchId);
  let ready;

  function ensureRow() {
    ready ??= db.insert(scoreboards).values({ matchId, nextCheckAt: new Date(0) }).onConflictDoNothing().catch((error) => {
      ready = undefined;
      throw error;
    });
    return ready;
  }

  return {
    async load() {
      await ensureRow();
      const [row] = await db.select().from(scoreboards).where(where);
      return toState(row);
    },

    /**
     * Takes the poll lease atomically. Only one instance gets a row back per due check, none while polling is
     * stopped. A fixture that differs from the stored one is due at once, even if the old one had finished.
     * A finished fixture is checked again until `settleMs` (an hour by default) after it was first read as over.
     */
    async claimPoll(fixtureId, now = Date.now(), { settleMs = settleMsOf(null) } = {}) {
      if (!fixtureId) return null;
      await ensureRow();
      const switched = sql`${scoreboards.fixtureId} is distinct from ${fixtureId}`;
      const [row] = await db.update(scoreboards)
        .set({
          nextCheckAt: new Date(now + pollLeaseMs),
          fixtureId,
          finished: sql`${scoreboards.finished} and ${scoreboards.fixtureId} is not distinct from ${fixtureId}`,
          finishedAt: sql`case when ${scoreboards.fixtureId} is not distinct from ${fixtureId} then ${scoreboards.finishedAt} end`,
        })
        .where(and(where, eq(scoreboards.polling, true), or(
          switched,
          and(
            or(eq(scoreboards.finished, false), gt(scoreboards.finishedAt, new Date(now - settleMs))),
            lte(scoreboards.nextCheckAt, new Date(now)),
          ),
        )))
        .returning();
      return row ? toState(row) : null;
    },

    async savePoll(poll) {
      await db.update(scoreboards).set({
        live: poll.live,
        fixtureId: poll.fixtureId,
        checkedAt: poll.checkedAt ? new Date(poll.checkedAt) : null,
        finished: poll.finished,
        finishedAt: poll.finishedAt ? new Date(poll.finishedAt) : null,
        nextCheckAt: new Date(poll.nextCheckAt),
        error: poll.error,
        quota: poll.quota,
        revision: sql`${scoreboards.revision} + 1`,
        updatedAt: new Date(),
      }).where(where);
    },

    /** Row lock keeps concurrent operator clicks from losing an increment. */
    async control(action, match) {
      await ensureRow();
      return db.transaction(async (tx) => {
        const [row] = await tx.select().from(scoreboards).where(where).for('update');
        const state = toState(row);
        const result = applyControl(state, action, match);
        if (result.error || !result.changed) return result.error ? result : { state };

        const [updated] = await tx.update(scoreboards).set({
          mode: result.mode,
          manual: result.manual,
          polling: result.polling,
          revision: sql`${scoreboards.revision} + 1`,
          updatedAt: new Date(),
        }).where(where).returning();
        return { state: toState(updated) };
      });
    },
  };
}
