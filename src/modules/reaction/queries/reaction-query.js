import 'server-only';

import { pickReactionArtwork } from '../../config/queries/config-query';
import { reactionClock } from '../../score/lib/periods';
import { getScore } from '../../score/queries/score-query';

/** Initial state and subsequent polls of /reaction share the same match and artwork selection. */
export async function getReaction(now = Date.now()) {
  const { match, score } = await getScore();
  return {
    match,
    score,
    hosts: match?.hosts ?? [],
    artwork: await pickReactionArtwork(match),
    ...reactionClock(score, now),
  };
}
