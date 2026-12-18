/**
 * Colours for canvases that cannot read CSS variables (lightweight-charts,
 * SVG strokes). Keep in step with the tokens at the top of index.css.
 * Gains are green and losses red: also told apart by the signed number,
 * never by colour alone. Electric blue is the accent.
 */
export const THEME = {
  ink: '#111318',
  ink70: '#2c313a',
  ink60: '#4a515c',
  muted: '#5e6672',
  plum: '#0f1115',
  plum600: '#1d3fcc',
  lilac: '#2f5bff',
  lilacTint: '#e5ebff',
  accent: '#2f5bff',
  lossInk: '#a12828',
  error: '#d23c3c',
  grid: 'rgba(17, 19, 24, 0.06)',
  border: 'rgba(17, 19, 24, 0.12)',
  crosshair: 'rgba(17, 19, 24, 0.35)',
  zero: 'rgba(17, 19, 24, 0.25)',
  /** Candles and stop/target lines: up = green, down = red. */
  up: '#12805c',
  down: '#d23c3c',
} as const;
