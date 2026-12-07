// Builds the compact sky catalog used by the app (src/data/sky.json).
//
// Source data: d3-celestial by Olaf Frohn (BSD-3-Clause), whose star list is
// derived from the HYG database (Hipparcos / Yale / Gliese).
// https://github.com/ofrohn/d3-celestial
//
// Usage: npm run catalog   (needs network access; output is committed)

import { writeFile, mkdir } from 'node:fs/promises';
import * as OpenCC from 'opencc-js';

// d3-celestial has Simplified Chinese only; derive Traditional (Taiwan) from it.
const toHant = OpenCC.Converter({ from: 'cn', to: 'tw' });
const LANGS = ['en', 'zh', 'ja', 'ko', 'fr', 'es', 'de'];

const BASE = 'https://raw.githubusercontent.com/ofrohn/d3-celestial/master/data/';
const OUT = new URL('../src/data/sky.json', import.meta.url);

const get = async (name) => {
  const res = await fetch(BASE + name);
  if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
  return res.json();
};

// d3-celestial stores RA as -180..180 degrees; normalize to 0..360.
const ra = (lon) => Math.round((((lon % 360) + 360) % 360) * 1000) / 1000;
const r = (v, d = 3) => Math.round(v * 10 ** d) / 10 ** d;

const angularDistance = ([a1, d1], [a2, d2]) => {
  const rad = Math.PI / 180;
  const c =
    Math.sin(d1 * rad) * Math.sin(d2 * rad) +
    Math.cos(d1 * rad) * Math.cos(d2 * rad) * Math.cos((a1 - a2) * rad);
  return Math.acos(Math.min(1, Math.max(-1, c))) / rad;
};

// Drop ring points closer than `minDeg` to the previous kept point.
const simplifyRing = (ring, minDeg) => {
  const out = [ring[0]];
  for (const p of ring.slice(1)) {
    if (angularDistance(out[out.length - 1], p) >= minDeg) out.push(p);
  }
  return out.length >= 4 ? out : null;
};

const [stars, lines, names, mw] = await Promise.all([
  get('stars.6.json'),
  get('constellations.lines.json'),
  get('constellations.json'),
  get('mw.json'),
]);

const sky = {
  source: 'd3-celestial (BSD-3-Clause), stars from the HYG database',
  // [ra°, dec°, magnitude, B-V color index]
  stars: stars.features
    .map((f) => [
      ra(f.geometry.coordinates[0]),
      r(f.geometry.coordinates[1]),
      r(f.properties.mag, 2),
      r(parseFloat(f.properties.bv) || 0.6, 2),
    ])
    .sort((a, b) => a[2] - b[2]),
  // id -> list of polylines of [ra°, dec°]
  lines: Object.fromEntries(
    lines.features.map((f) => [
      f.id,
      f.geometry.coordinates.map((line) => line.map(([lo, la]) => [ra(lo), r(la)])),
    ]),
  ),
  // id -> { n: { lang: name }, rank, c: [ra°, dec°] label anchor }
  names: Object.fromEntries(
    names.features.map((f) => [
      f.id,
      {
        n: {
          ...Object.fromEntries(LANGS.map((l) => [l, f.properties[l] || f.properties.name])),
          en: f.properties.name,
          'zh-Hant': toHant(f.properties.zh || f.properties.name),
        },
        rank: Number(f.properties.rank),
        c: [ra(f.geometry.coordinates[0]), r(f.geometry.coordinates[1])],
      },
    ]),
  ),
  // Milky Way brightness levels 1 (faint, outer) .. 5 (bright core).
  milkyWay: mw.features.map((f) =>
    f.geometry.coordinates
      .flat()
      .map((ring) => simplifyRing(ring.map(([lo, la]) => [r(ra(lo), 1), r(la, 1)]), 0.6))
      .filter(Boolean),
  ),
};

await mkdir(new URL('.', OUT), { recursive: true });
await writeFile(OUT, JSON.stringify(sky));
console.log(
  `stars=${sky.stars.length} constellations=${Object.keys(sky.lines).length} ` +
    `mwRings=${sky.milkyWay.map((l) => l.length).join('/')} -> ${OUT.pathname}`,
);
