/**
 * Geometry of the statistics graphic, in artwork pixels (public/stats/background.png).
 * Shared by the /stats page and scripts/gt-psd so the web graphic and the GT title stay aligned.
 */
export const artwork = { width: 1670, height: 941 };

/** Centres of the two empty score boxes in the artwork. */
export const scoreBoxes = { y: 277, left: 754, right: 918, fontSize: 86 };

/** Inner area of the empty statistics panel. */
export const panel = { left: 522, top: 350, width: 626, height: 466 };
export const panelPaddingY = 6;
export const inset = 22;

/** Every row is one text line: home value, label, away value. Rows are spaced evenly (justify-evenly). */
export const group = {
  textHeight: 24,
  textSize: 19,
  valueColumn: 150,
};

/**
 * Top of each row's text line, matching the browser's justify-evenly layout.
 * @param {Array<{layer: string}>} rows
 */
export function groupPositions(rows) {
  const content = rows.length * group.textHeight;
  const space = (panel.height - panelPaddingY * 2 - content) / (rows.length + 1);
  return rows.map((row, index) => ({ layer: row.layer, textTop: panel.top + panelPaddingY + space + index * (group.textHeight + space) }));
}
