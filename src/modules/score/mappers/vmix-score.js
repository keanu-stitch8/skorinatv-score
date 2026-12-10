const dash = '–';

/** Score columns of a vMix row (GT field names), shared by /api/score, /api/stats and /api/reaction. */
export function toVmixScoreRow(score) {
  return {
    'home-score.Text': String(score.home ?? dash),
    'away-score.Text': String(score.away ?? dash),
  };
}
