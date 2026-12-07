import type { RingId } from './config';

/** Poster geometry in poster units: width is always 1000, height follows the paper ratio. */
export interface Layout {
  W: number;
  H: number;
  inset: number; // frame inset
  cx: number;
  cy: number;
  Ro: number; // outer radius of the chart (rings included)
  Ri: number; // radius of the sky disc (the horizon)
  titleY: number;
  subtitleY: number;
  dividerY: number;
  detailsY: number;
}

/** Height (poster units) kept free under the chart for the title, subtitle and details. */
const MIN_WORDS = 320;

export function computeLayout(ring: RingId, legend: boolean, ratio: number): Layout {
  const W = 1000;
  const H = W * ratio;
  const inset = 50;
  // Taller sheets get a slightly larger share of height for the chart.
  const shape = {
    plain: { Ro: 375, Ri: 375 },
    compass: { Ro: 390, Ri: 352 },
    heritage: { Ro: 368, Ri: 296 },
    clock: { Ro: 388, Ri: 330 },
    orbit: { Ro: 386, Ri: 336 },
  }[ring];
  // A legend sits in the top corners, so the chart moves down to make room.
  const cyShare = legend ? 0.415 : ring === 'plain' ? 0.37 : 0.385;
  const pad = legend ? 115 : ring === 'clock' || ring === 'orbit' ? 58 : 45;
  // On squarer sheets (4 : 5) the words would be squeezed under the chart: shrink the chart
  // (both radii by the same amount, so the ring band keeps its width) to keep MIN_WORDS free.
  const fit = (H - 2 * inset - pad - MIN_WORDS) / 2;
  const shrink = Math.max(0, Math.min(shape.Ro - fit, shape.Ro * 0.12));
  const Ro = shape.Ro - shrink;
  const Ri = shape.Ri - shrink;
  const cy = Math.max(cyShare * H, inset + Ro + pad);
  const bottom = cy + Ro;
  const space = H - inset - bottom;
  return {
    W,
    H,
    inset,
    cx: W / 2,
    cy,
    Ro,
    Ri,
    titleY: bottom + space * 0.3,
    subtitleY: bottom + space * 0.3 + 40,
    dividerY: bottom + space * 0.53,
    detailsY: bottom + space * 0.64,
  };
}

/** Rough text width estimate (em units) used to shrink long titles to fit. */
export function estimateEm(text: string, letterSpacingEm = 0): number {
  let w = 0;
  for (const ch of text) {
    const cjk = /[\u2e80-\u9fff\uac00-\ud7af\uff00-\uffef]/.test(ch);
    w += (cjk ? 1 : /[A-Z]/.test(ch) ? 0.7 : 0.52) + letterSpacingEm;
  }
  return w;
}

export function fitFontSize(text: string, base: number, maxWidth: number, letterSpacingEm = 0): number {
  const em = estimateEm(text, letterSpacingEm);
  return em * base > maxWidth ? maxWidth / em : base;
}
