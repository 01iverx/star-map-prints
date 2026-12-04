import { afterEach, describe, expect, it, vi } from 'vitest';
import { exportPoster, type ExportJob } from './exporter';

interface Captured {
  srcs: string[];
  canvases: { width: number; height: number }[];
  created: string[];
  revoked: string[];
}

/** Minimal browser stand-ins: enough DOM, canvas and Image for the exporter. */
function env(ua: string, opts: { imageFails?: boolean; fetch?: () => Promise<Response>; platform?: string; touch?: number } = {}): Captured {
  const cap: Captured = { srcs: [], canvases: [], created: [], revoked: [] };
  const blobs = new Map<string, Blob>();
  let n = 0;
  vi.stubGlobal('navigator', { userAgent: ua, platform: opts.platform ?? 'MacIntel', maxTouchPoints: opts.touch ?? 0 });
  vi.stubGlobal('fetch', opts.fetch ?? (() => Promise.reject(new Error('offline'))));
  vi.stubGlobal('XMLSerializer', class {
    serializeToString(el: { __xml: string }) {
      return el.__xml;
    }
  });
  vi.spyOn(URL, 'createObjectURL').mockImplementation((b: Blob | MediaSource) => {
    const u = `blob:${n++}`;
    blobs.set(u, b as Blob);
    cap.created.push(u);
    return u;
  });
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation((u: string) => {
    cap.revoked.push(u);
  });
  vi.stubGlobal('Image', class {
    onload?: () => void;
    onerror?: () => void;
    private s = '';
    set src(u: string) {
      this.s = u;
      blobs.get(u)!.text().then((t) => {
        cap.srcs.push(t);
        if (opts.imageFails) this.onerror!();
        else this.onload!();
      });
    }
    get src() {
      return this.s;
    }
  });
  vi.stubGlobal('document', {
    body: { appendChild() {} },
    createElement: (tag: string) => {
      if (tag !== 'canvas') return { click() {}, remove() {}, href: '' };
      const c = {
        width: 0,
        height: 0,
        getContext: () => ({ fillRect() {}, drawImage() {} }),
        toBlob: (cb: (b: Blob) => void) => cb(new Blob(['x'])),
      };
      cap.canvases.push(c);
      return c;
    },
  });
  return cap;
}

function fakeSvg(vb: string) {
  const a: Record<string, string> = { viewBox: vb };
  return {
    textContent: 'X',
    getAttribute: (k: string) => a[k],
    setAttribute: (k: string, v: string) => {
      a[k] = v;
    },
    cloneNode: () => ({
      removeAttribute() {},
      insertBefore() {},
      __xml: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${a.viewBox}" width="300mm" height="400mm"><rect/></svg>`,
    }),
  } as unknown as SVGSVGElement & { setAttribute(k: string, v: string): void };
}

const job = (svg: SVGSVGElement, x: Partial<ExportJob> = {}): ExportJob => ({
  svg,
  font: 'serif',
  format: 'png',
  widthMm: 300,
  heightMm: 400,
  dpi: 100,
  paper: '#000',
  filename: 'f',
  title: 't',
  ...x,
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('exporter', () => {
  it('rasterises with the viewBox captured together with the SVG text', async () => {
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const cap = env('Mozilla/5.0 Chrome/130', { fetch: () => gate.then(() => Promise.reject(new Error('offline'))) });
    const svg = fakeSvg('0 0 1000 1333.33');
    const p = exportPoster(job(svg));
    svg.setAttribute('viewBox', '-37.04 -37.04 1074.07 1474.07'); // profile switched while fonts load
    release();
    await p;
    expect(cap.srcs[0]).toContain('viewBox="0 0 1000 1333.33"');
  });

  it('caps canvas area on iOS Chrome like Safari (all iOS browsers are WebKit)', async () => {
    const cap = env(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1',
      { platform: 'iPhone', touch: 5 },
    );
    await exportPoster(job(fakeSvg('0 0 1000 1333.33'), { widthMm: 450, heightMm: 600, dpi: 300 }));
    const c = cap.canvases[0];
    expect(c.width * c.height).toBeLessThanOrEqual(16_777_216);
  });

  it('revokes the object URL when the SVG fails to load', async () => {
    const cap = env('Mozilla/5.0 Chrome/130', { imageFails: true });
    await expect(exportPoster(job(fakeSvg('0 0 1000 1333.33')))).rejects.toThrow('Could not rasterise');
    expect(cap.revoked).toEqual(cap.created);
  });
});
