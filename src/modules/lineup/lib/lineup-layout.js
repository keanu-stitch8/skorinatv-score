/** Canvas of each /lineup format: 16:9 for streams, 4:3 for the venue videotron (2880×2160). */
export const canvases = {
  '16x9': { width: 1920, height: 1080 },
  '4x3': { width: 2880, height: 2160 },
};

/** Format of `/lineup?size=…`; anything unknown is 16:9. */
export const lineupSize = (value) => (Object.hasOwn(canvases, value) ? value : '16x9');

/**
 * Sizes in canvas pixels. One panel per team, home on the left. At 16:9 the bench stands beside the starters;
 * at 4:3 there is height to spare, so it goes under them in two columns.
 * `scale` enlarges the event name, which is drawn for the 1920 canvas.
 */
export const layouts = {
  '16x9': {
    scale: 1,
    title: { top: 72, size: 58 },
    panel: { top: 168, bottom: 44, side: 80, gap: 32, radius: 36, border: 3, padding: 30 },
    crest: { width: 116, height: 124, gap: 24 },
    team: { name: 42, coach: 20 },
    header: 124,
    starter: { row: 60, number: 48, name: 32, numberWidth: 64 },
    bench: { beside: true, width: 288, title: 20, titleRow: 60, row: 39, number: 25, name: 19, numberWidth: 36 },
  },
  '4x3': {
    scale: 1.5,
    title: { top: 112, size: 96 },
    panel: { top: 270, bottom: 80, side: 90, gap: 60, radius: 54, border: 4, padding: 54 },
    crest: { width: 220, height: 240, gap: 40 },
    team: { name: 76, coach: 36 },
    header: 240,
    starter: { row: 84, number: 76, name: 56, numberWidth: 108 },
    bench: { beside: false, title: 36, titleRow: 60, row: 46, number: 40, name: 29, numberWidth: 60 },
  },
};
