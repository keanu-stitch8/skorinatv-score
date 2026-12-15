/**
 * Position groups from back to front. BetsAPI calls the goalkeeper "Guard". aseanutdfc.com lists the bench without
 * positions ("Substitute"), shown as one group without a label.
 */
const positions = [['Guard', 'Kiper'], ['Defender', 'Bek'], ['Midfielder', 'Gelandang'], ['Forward', 'Penyerang'], ['Substitute', '']];
const unknown = 'Lainnya';

/** Operator-facing name of a BetsAPI position. */
export const positionLabel = (position) => positions.find(([key]) => key === position)?.[1] ?? unknown;

/** Sort key: goalkeepers first, unknown positions last. */
export function positionRank(position) {
  const index = positions.findIndex(([key]) => key === position);
  return index === -1 ? positions.length : index;
}

/**
 * Consecutive players of the same position, with their label. Players arrive sorted by `positionRank`.
 * @template {{position: string | null}} P
 * @param {P[]} players
 * @returns {Array<{label: string, players: P[]}>}
 */
export function groupByPosition(players) {
  const groups = [];
  for (const player of players) {
    const label = positionLabel(player.position);
    const last = groups.at(-1);
    if (last?.label === label) last.players.push(player);
    else groups.push({ label, players: [player] });
  }
  return groups;
}
