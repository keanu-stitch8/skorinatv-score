import { inspectArtwork } from '../lib/artwork.js';
import { parseMatchInput } from '../lib/match.js';

/** @returns {Promise<{match: object} | {errors: object}>} */
export async function createMatch(store, input) {
  const { value, errors } = parseMatchInput(input);
  return errors ? { errors } : { match: await store.create(value) };
}

/** @returns {Promise<{match: object} | {errors: object} | null>} null when the match does not exist */
export async function updateMatch(store, id, input) {
  const { value, errors } = parseMatchInput(input);
  if (errors) return { errors };
  const match = await store.update(id, value);
  return match ? { match } : null;
}

/** Copy for the next leg: same teams, colours, competition and kickoff. API ids, artwork and score start empty. */
export async function duplicateMatch(store, id) {
  const source = await store.get(id);
  if (!source) return null;
  const match = await store.create({
    homeName: source.homeName,
    awayName: source.awayName,
    homeColor: source.homeColor,
    awayColor: source.awayColor,
    competition: source.competition,
    kickoffAt: source.kickoffAt,
    sportapiFixtureId: null,
    sportapiLabel: null,
    espnEventId: null,
    espnLabel: null,
    milklifeMatchId: null,
    milklifeLabel: null,
    aseanMatchId: null,
    aseanLabel: null,
    scoreSource: 'manual',
    statsSource: null,
  });
  return { match };
}

/** @returns {Promise<{match: object} | {error: string} | null>} */
export async function saveArtwork(store, id, bytes) {
  const image = inspectArtwork(bytes);
  if (image.error) return { error: image.error };
  const match = await store.saveArtwork(id, { content: bytes, ...image });
  return match ? { match } : null;
}
