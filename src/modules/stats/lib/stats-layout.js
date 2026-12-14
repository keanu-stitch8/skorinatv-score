/**
 * Geometry of the statistics graphic, in artwork pixels. Measured on the designer's 1920×1080 mockup
 * (`Statistic Board.psd`, 10 Dec 2026): its text layers and the artwork it sits on.
 * Shared by the /stats page and scripts/gt-psd so the web graphic and the GT title stay aligned.
 */
export const artwork = { width: 1920, height: 1080 };

/**
 * The two score boxes: `left`/`right` are the digit centres, `y` the middle of the digit (glyph top 212,
 * baseline 297). The score is solid white Nunito Sans Black. `box` is the outline drawn by the config preview
 * and the generic background.
 */
export const scoreBoxes = { y: 255, baseline: 297, left: 641, right: 1277, fontSize: 117, box: { width: 150, height: 112 } };

/**
 * Match status (kickoff, period and clock, half-time, full-time) between the artwork's "DATA STATISTIC / HASIL
 * PERTANDINGAN" heading (glyphs end at y 291) and the panel (top 355), between the score boxes. Same type as
 * the /score status, smaller.
 */
export const status = { baseline: 333, fontSize: 24, maxWidth: 480, faux: 1 };

/** Team crest boxes on both sides of the panel, where the designer's artwork had its crests. */
export const logo = {
  x: { home: 345, away: 1575 }, y: 605, width: 400, height: 510, shadow: '0 18px 22px rgba(0, 0, 0, .45)',
};

/** Stands in for a missing crest. */
export const teamName = { baseline: 625, fontSize: 52, maxWidth: 400, faux: 1 };

/** Nunito Sans' baseline in a `line-height: 1` box, in em (ascent 1.011, descent 0.353). */
export const nunitoBaseline = 0.829;

/** The statistics panel drawn in the artwork (its rounded white border). */
export const panel = { left: 598, top: 355, width: 725, height: 517 };

/**
 * Rows follow the mockup: Arial 28 px, value centred in its column, label centred on the panel, a 1 px white
 * divider that fades out at both ends under each row. With 10 rows the first baseline is 416 and the last 819.
 * Fewer rows stay centred on the same line.
 */
export const group = {
  rowHeight: 44.8,
  /** Middle of the stack, from the first row's top (baseline − 33.5) to the last divider. */
  centreY: 606.5,
  /** Baseline sits this far above the row's bottom; the divider is drawn just under it. */
  baselineFromBottom: 11.3,
  textSize: 28,
  /** Centres of the home value, the label and the away value. */
  x: { home: 697, label: 960, away: 1223.5 },
  divider: { left: 643, right: 1269 },
  /** Yellow and red card swatches in place of a label, standing on the baseline. */
  swatch: { width: 57, height: 26 },
};

/** Arial's baseline in a `line-height: 1` box, in em ((ascent 0.905 + descent 0.212 − 1) / 2 below the ascent). */
export const arialBaseline = 0.8465;

/**
 * Baseline and row box of each statistic, stacked around `group.centreY`.
 * `textTop` is the top of a `line-height: 1` Arial line at `group.textSize` sitting on that baseline.
 * @param {Array<{layer: string}>} rows
 */
export function groupPositions(rows) {
  const top = group.centreY - (rows.length * group.rowHeight) / 2;
  return rows.map((row, index) => {
    const bottom = top + (index + 1) * group.rowHeight;
    const baseline = bottom - group.baselineFromBottom;
    return { layer: row.layer, top: bottom - group.rowHeight, bottom, baseline, textTop: baseline - arialBaseline * group.textSize };
  });
}
