// Small seal script (小篆) for the designer's seal, drawn from 崇羲篆體 (Chongxi Seal).
//
// 崇羲篆體 © Academia Sinica (中央研究院), licensed CC BY-ND 3.0 TW or later.
// The font file is shipped and loaded exactly as published (public/fonts/), never
// subset, converted or edited. It is only used to typeset the seal characters,
// whose outlines are drawn into the poster like any rendered text.
// https://xiaoxue.iis.sinica.edu.tw/chongxi/

import type { Font } from 'opentype.js';

export const SEAL_FONT_CREDIT = '崇羲篆體 © 中央研究院 (CC BY-ND 3.0 TW)';
const FONT_URL = `${import.meta.env.BASE_URL}fonts/chongxi_seal.otf`;

/** One seal character, as SVG path data centred on (0, 0) at a font size of 100. */
export type SealGlyph = string;

let fontPromise: Promise<Font> | null = null;
let toTrad: ((s: string) => string) | null = null;

function loadFont(): Promise<Font> {
  fontPromise ??= (async () => {
    const [{ parse }, res] = await Promise.all([import('opentype.js'), fetch(FONT_URL)]);
    if (!res.ok) throw new Error(`seal font: HTTP ${res.status}`);
    return parse(await res.arrayBuffer());
  })();
  fontPromise.catch(() => (fontPromise = null)); // allow a retry after a failed download
  return fontPromise;
}

async function traditional(ch: string): Promise<string> {
  if (!toTrad) {
    const OpenCC = await import('opencc-js/cn2t');
    toTrad = OpenCC.Converter({ from: 'cn', to: 't' });
  }
  return toTrad(ch);
}

/**
 * Seal-script outlines for `chars`, or null if the font lacks any of them (the seal
 * then falls back to regular script as a whole, so the two styles never mix).
 * Simplified characters are looked up in their traditional form, as 說文 has them.
 */
export async function sealGlyphs(chars: string[]): Promise<SealGlyph[] | null> {
  if (!chars.length) return null;
  const font = await loadFont();
  const out: SealGlyph[] = [];
  for (const ch of chars) {
    let g = font.charToGlyph(ch);
    if (!g || g.index === 0) g = font.charToGlyph(await traditional(ch));
    if (!g || g.index === 0) return null;
    const k = 100 / font.unitsPerEm;
    const b = g.getBoundingBox();
    // Centre the glyph's ink box on the origin (font y points up, SVG y points down).
    out.push(g.getPath(-((b.x1 + b.x2) / 2) * k, ((b.y1 + b.y2) / 2) * k, 100).toPathData(2));
  }
  return out;
}
