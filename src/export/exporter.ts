// Turns the live poster <svg> into downloadable files.
// Fonts are embedded (subset to the poster's own characters) so the output
// looks the same outside the browser and when rasterised.

import type { FontId } from '../poster/config';
import { cjkFamilies, type Lang } from '../i18n';

export type ExportFormat = 'svg' | 'png' | 'jpg' | 'pdf';

const W = ':wght@300;400;500;600';
const LATIN = {
  serif: ['Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400'],
  sans: [] as string[],
};
/** Google Fonts families for a poster: Jost (labels), the Latin face, and the language's CJK faces. */
function families(font: FontId, lang: Lang, extra: string[]): string[] {
  const cjk = [...cjkFamilies(lang), 'Noto Serif SC', 'Noto Sans SC'].map((f) => f.replace(/ /g, '+') + W);
  return Array.from(new Set(['Jost' + W, ...LATIN[font], 'Pinyon+Script', ...cjk, ...extra]));
}

const blobToDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });

/** Fetches Google Fonts subset to `text` and inlines the font files as data URLs. */
async function embeddedFontCss(font: FontId, lang: Lang, text: string, extra: string[]): Promise<string> {
  const chars = Array.from(new Set(Array.from(text + '0123456789°·,.ABCDEFGHIJKLMNOPQRSTUVWXYZ'))).join('');
  const url =
    'https://fonts.googleapis.com/css2?' +
    families(font, lang, extra).map((f) => `family=${f}`).join('&') +
    `&text=${encodeURIComponent(chars)}&display=block`;
  try {
    const css = await (await fetch(url)).text();
    const urls = Array.from(new Set(css.match(/https:\/\/fonts\.gstatic\.com\/[^)'"\s]+/g) ?? []));
    const data = await Promise.all(urls.map(async (u) => [u, await blobToDataUrl(await (await fetch(u)).blob())] as const));
    let out = css;
    for (const [u, d] of data) out = out.split(u).join(d);
    return out;
  } catch {
    // Offline: fall back to whatever fonts the viewer has installed.
    return '';
  }
}

export async function serializePoster(svg: SVGSVGElement, font: FontId, lang: Lang = 'en', extraFonts: string[] = []): Promise<string> {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.removeAttribute('class');
  clone.removeAttribute('style');
  const css = await embeddedFontCss(font, lang, svg.textContent ?? '', extraFonts);
  if (css) {
    const style = document.createElementNS('http://www.w3.org/2000/svg', 'style');
    style.textContent = css;
    clone.insertBefore(style, clone.firstChild);
  }
  return '<?xml version="1.0" encoding="UTF-8"?>\n' + new XMLSerializer().serializeToString(clone);
}

/** WebKit (Safari, and every browser on iOS/iPadOS) caps canvas area at 16,777,216 px. */
const isWebKitCapped = () =>
  /iP(hone|ad|od)/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) || // iPadOS desktop UA
  /^((?!chrome|android|crios|fxios).)*safari/i.test(navigator.userAgent);
const maxCanvasArea = () => (isWebKitCapped() ? 16_700_000 : 60_000_000);

function loadImage(svgText: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(new Blob([svgText], { type: 'image/svg+xml' }));
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not rasterise the poster'));
    };
    img.src = url;
  });
}

/** Re-targets the SVG text to a sub-rectangle of its viewBox and a pixel size. */
function cropSvg(svgText: string, vb: number[], pxW: number, pxH: number): string {
  return svgText.replace(/<svg\b[^>]*>/, (tag) =>
    tag
      .replace(/\sviewBox="[^"]*"/, ` viewBox="${vb.join(' ')}"`)
      .replace(/\swidth="[^"]*"/, ` width="${pxW}"`)
      .replace(/\sheight="[^"]*"/, ` height="${pxH}"`),
  );
}

async function rasterise(svgText: string, vb: number[], pxW: number, pxH: number, paper: string) {
  const img = await loadImage(cropSvg(svgText, vb, pxW, pxH));
  const canvas = document.createElement('canvas');
  canvas.width = pxW;
  canvas.height = pxH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not available');
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, pxW, pxH);
  ctx.drawImage(img, 0, 0, pxW, pxH);
  URL.revokeObjectURL(img.src);
  return canvas;
}

const toBlob = (canvas: HTMLCanvasElement, type: string, quality?: number) =>
  new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Image encoding failed'))), type, quality),
  );

export function download(blob: Blob, filename: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}

export interface ExportJob {
  svg: SVGSVGElement;
  font: FontId;
  lang?: Lang;
  /** Extra Google Fonts family specs used by the poster (e.g. the seal face). */
  extraFonts?: string[];
  format: ExportFormat;
  /** Physical page size in millimetres. */
  widthMm: number;
  heightMm: number;
  dpi: number;
  paper: string;
  filename: string;
  title: string;
}

/** Returns the effective dpi used (may be lower than requested for huge sheets). */
export async function exportPoster(job: ExportJob): Promise<number> {
  // Read the viewBox before any await: the live poster can re-render while fonts load.
  const vb = job.svg.getAttribute('viewBox')!.split(/\s+/).map(Number);
  const svgText = await serializePoster(job.svg, job.font, job.lang, job.extraFonts);
  if (job.format === 'svg') {
    download(new Blob([svgText], { type: 'image/svg+xml' }), `${job.filename}.svg`);
    return job.dpi;
  }

  let pxW = Math.round((job.widthMm / 25.4) * job.dpi);
  let pxH = Math.round((job.heightMm / 25.4) * job.dpi);

  if (job.format === 'png' || job.format === 'jpg') {
    const cap = maxCanvasArea();
    if (pxW * pxH > cap) {
      const s = Math.sqrt(cap / (pxW * pxH));
      pxW = Math.floor(pxW * s);
      pxH = Math.floor(pxH * s);
    }
    const canvas = await rasterise(svgText, vb, pxW, pxH, job.paper);
    const blob = await toBlob(canvas, job.format === 'png' ? 'image/png' : 'image/jpeg', 0.95);
    download(blob, `${job.filename}.${job.format}`);
    return Math.round((pxW / job.widthMm) * 25.4);
  }

  // PDF: render in horizontal strips so large sheets keep full resolution
  // without exceeding browser canvas limits; strips overlap slightly to hide seams.
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ unit: 'mm', format: [job.widthMm, job.heightMm], orientation: 'portrait', compress: true });
  pdf.setProperties({ title: job.title, creator: 'Star Map Prints' });
  const stripPx = Math.max(256, Math.floor(12_000_000 / pxW));
  const overlap = 2;
  const unitsPerPx = vb[3] / pxH;
  for (let y0 = 0; y0 < pxH; y0 += stripPx) {
    const top = Math.max(0, y0 - overlap);
    const h = Math.min(pxH, y0 + stripPx) - top;
    const strip = await rasterise(svgText, [vb[0], vb[1] + top * unitsPerPx, vb[2], h * unitsPerPx], pxW, h, job.paper);
    const data = strip.toDataURL('image/jpeg', 0.95);
    pdf.addImage(data, 'JPEG', 0, (top / pxH) * job.heightMm, job.widthMm, (h / pxH) * job.heightMm, undefined, 'NONE');
    strip.width = strip.height = 0;
  }
  download(pdf.output('blob'), `${job.filename}.pdf`);
  return job.dpi;
}
