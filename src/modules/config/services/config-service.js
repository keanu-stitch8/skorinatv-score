import { inspectArtwork, inspectLogo, logoSides } from '../lib/artwork.js';
import { parseHosts } from '../lib/hosts.js';
import { parseMatchInput } from '../lib/match.js';

const saweriaKey = 'saweria';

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

/** Copy for the next leg: same teams, colours, competition, kickoff and hosts. API ids, artwork, logos and score start empty. */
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
    betsapiEventId: null,
    betsapiLabel: null,
    ileagueMatchId: null,
    ileagueLabel: null,
    scoreSource: 'manual',
    statsSource: null,
    lineupSource: null,
    hosts: source.hosts ?? [],
  });
  return { match };
}

const artworkKinds = ['score', 'stats', 'lineup'];

/**
 * A new match made from an old one, with the form's own schedule and sources. `copy` says what the old match lends:
 * `logos` maps a new side to the old side whose logo it takes (`{home: 'away'}` when the teams swap sides), `hosts`
 * and `artwork` (all three) are on or off. Nothing is saved when the form is invalid; the old match stays untouched.
 * @param {{logos?: {home?: 'home' | 'away', away?: 'home' | 'away'}, hosts?: boolean, artwork?: boolean}} copy
 * @returns {Promise<{match: object} | {errors: object} | null>} null when the old match does not exist
 */
export async function duplicateWith(store, id, input, copy = {}) {
  const source = await store.get(id);
  if (!source) return null;
  const { value, errors } = parseMatchInput(input);
  if (errors) return { errors };
  let match = await store.create({ ...value, hosts: copy.hosts ? source.hosts ?? [] : [] });
  for (const side of logoSides) {
    const from = copy.logos?.[side];
    const logo = logoSides.includes(from) ? await store.logo(id, from) : null;
    if (logo) match = await store.saveLogo(match.id, side, { content: logo.content, contentType: logo.contentType }) ?? match;
  }
  if (copy.artwork) {
    for (const kind of artworkKinds) {
      const art = await store.artwork(id, kind);
      const image = art && inspectArtwork(art.content);
      if (image && !image.error) match = await store.saveArtwork(match.id, { content: art.content, ...image }, kind) ?? match;
    }
  }
  return { match };
}

/** @returns {Promise<{match: object} | {error: string} | null>} */
export async function saveArtwork(store, id, bytes, kind = 'stats') {
  const image = inspectArtwork(bytes);
  if (image.error) return { error: image.error };
  const match = await store.saveArtwork(id, { content: bytes, ...image }, kind);
  return match ? { match } : null;
}

/** @returns {Promise<{match: object} | {errors: object} | null>} */
export async function saveHosts(store, id, input) {
  const { value, errors } = parseHosts(input);
  if (errors) return { errors };
  const match = await store.saveHosts(id, value);
  return match ? { match } : null;
}

/** @returns {Promise<{match: object} | {error: string} | null>} null for an unknown match or side */
export async function saveLogo(store, id, side, bytes) {
  if (!logoSides.includes(side)) return null;
  const image = inspectLogo(bytes);
  if (image.error) return { error: image.error };
  const match = await store.saveLogo(id, side, { content: bytes, contentType: image.contentType });
  return match ? { match } : null;
}

/** @typedef {{url: string | null, updatedAt: string | null}} SaweriaInfo */

/** @returns {SaweriaInfo} */
function toSaweriaInfo(metadata) {
  const updatedAt = metadata?.updatedAt ?? null;
  return { url: updatedAt ? `/api/config/saweria?v=${Date.parse(updatedAt)}` : null, updatedAt };
}

/** @param {Uint8Array} bytes @returns {Promise<SaweriaInfo | {error: string}>} */
export async function saveSaweria(store, bytes) {
  const image = inspectLogo(bytes);
  if (image.error) return { error: image.error };
  return toSaweriaInfo(await store.saveSiteImage(saweriaKey, { content: bytes, contentType: image.contentType }));
}

export async function removeSaweria(store) {
  await store.removeSiteImage(saweriaKey);
  return toSaweriaInfo();
}

export const getSaweria = (store) => store.siteImage(saweriaKey);

/** Reads metadata without loading the image bytes. */
export async function saweriaInfo(store) {
  return toSaweriaInfo(await store.siteImageInfo(saweriaKey));
}
