/**
 * Geometry of the statistics graphic, in artwork pixels (public/stats/background.png).
 * Shared by the /stats page and scripts/gt-psd so the web graphic and the GT title stay aligned.
 */
export const artwork = { width: 1670, height: 941 };

/** Centres of the two empty score boxes in the artwork. */
export const scoreBoxes = { y: 277, left: 754, right: 918, fontSize: 86 };

/** Inner area of the empty statistics panel. */
export const panel = { left: 522, top: 350, width: 626, height: 466 };
export const inset = 22;

/**
 * Rows follow the designer's GT title: one line each (home value, label, away value) with a divider
 * under it, a fixed row height, the stack centred in the panel. Home values sit flush left in their column, away values flush right.
 * Sizes are the PSD's (1920 px wide) divided by its scale to the artwork (1920 / 1670).
 */
export const group = {
  rowHeight: 39,
  textHeight: 28,
  textSize: 24,
  valueColumn: 126,
  /** Yellow and red card swatches in place of a label. */
  swatch: { width: 53, height: 25 },
};

/**
 * Top of each row's text line, matching the browser layout (rows of `rowHeight`, centred in the panel).
 * @param {Array<{layer: string}>} rows
 */
export function groupPositions(rows) {
  const top = panel.top + (panel.height - rows.length * group.rowHeight) / 2;
  return rows.map((row, index) => ({ layer: row.layer, textTop: top + index * group.rowHeight + (group.rowHeight - group.textHeight) / 2 }));
}
