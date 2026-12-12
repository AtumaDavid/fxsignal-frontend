/**
 * Colours for canvases that cannot read CSS variables (lightweight-charts,
 * SVG strokes). Keep in step with the tokens at the top of index.css.
 * Gains are lilac/plum and losses crimson/rose: told apart by lightness and
 * the signed number, never by colour alone.
 */
export const THEME = {
  ink: '#17122f',
  ink70: '#3d3760',
  ink60: '#4a4466',
  muted: '#857da0',
  plum: '#1e1546',
  plum600: '#3b2e85',
  lilac: '#8b7bf2',
  lilacTint: '#e9e4ff',
  accent: '#3fd0c9',
  lossInk: '#5c1233',
  error: '#b0145a',
  grid: 'rgba(23, 18, 47, 0.06)',
  border: 'rgba(23, 18, 47, 0.12)',
  crosshair: 'rgba(23, 18, 47, 0.35)',
  zero: 'rgba(23, 18, 47, 0.25)',
  /** Candles and stop/target lines: up = plum 600, down = brick (as in the design's chart). */
  up: '#3b2e85',
  down: '#b0145a',
} as const;
