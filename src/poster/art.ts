// Constellation illustrations by Johan Meuris, from Stellarium's "modern" sky
// culture, under the Free Art License 1.3 (https://artlibre.org/licence/lal/en/).
// Images live unmodified in public/art/constellations/.

import catalog from '../data/art.json';

export const ART_CREDIT = 'Constellation art: Johan Meuris / Stellarium (Free Art License)';

let pending: Promise<Record<string, string>> | null = null;

const toDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });

/** All illustrations as data URLs, keyed by file name. Data URLs survive SVG export. */
export function loadConstellationArt(): Promise<Record<string, string>> {
  pending ??= (async () => {
    const files = Object.values(catalog as Record<string, { file: string }>).map((f) => f.file);
    const entries = await Promise.all(
      files.map(async (file) => {
        const res = await fetch(`${import.meta.env.BASE_URL}art/constellations/${file}`);
        if (!res.ok) throw new Error(`art ${file}: HTTP ${res.status}`);
        return [file, await toDataUrl(await res.blob())] as const;
      }),
    );
    return Object.fromEntries(entries);
  })();
  pending.catch(() => (pending = null));
  return pending;
}
