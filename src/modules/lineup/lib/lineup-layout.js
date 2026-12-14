/** Geometry of the line-up graphic (/lineup), in artwork pixels. The page scales it to any 16:9 input, such as the 3840×2160 LED. */
export const artwork = { width: 1920, height: 1080 };

export const title = { top: 72, size: 58 };

/** One panel per team, home on the left; the bench stands beside the starters. */
export const panel = { top: 168, bottom: 44, side: 80, gap: 32, radius: 36, border: 3, padding: 30 };

export const header = { height: 124, crest: { width: 116, height: 124 }, gap: 24, name: 42, coach: 20 };

export const starter = { row: 60, number: 48, name: 32, numberWidth: 64 };

/** The panel holds a bench of 15. */
export const bench = { width: 288, title: 20, titleRow: 60, row: 39, number: 25, name: 19, numberWidth: 36 };
