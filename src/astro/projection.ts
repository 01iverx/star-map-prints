// Zenith-centred azimuthal equidistant projection, as seen lying on your
// back looking up: north at the top, east on the LEFT, west on the right.
// The horizon (alt = 0) maps to radius R; the zenith to the centre.

import type { HorizontalPoint } from './sky';

export type XY = [number, number];

const DEG = Math.PI / 180;
/** Points further below the horizon than this are pinned to a ring outside the disc. */
const CLAMP_ALT = -20;

export function project({ alt, az }: HorizontalPoint, R: number): XY {
  const r = ((90 - Math.max(alt, CLAMP_ALT)) / 90) * R;
  return [-r * Math.sin(az * DEG), -r * Math.cos(az * DEG)];
}

/** Projects a polyline. Long runs below the horizon are filled in along the
 *  clamp ring so no chord can cut back across the visible disc. */
function projectPoints(points: HorizontalPoint[], R: number, closed: boolean): XY[] {
  const out: XY[] = [];
  const n = points.length;
  const last = closed ? n : n - 1;
  for (let i = 0; i < n; i++) {
    const p = points[i];
    out.push(project(p, R));
    if (i >= last) break;
    const q = points[(i + 1) % n];
    if (p.alt <= CLAMP_ALT && q.alt <= CLAMP_ALT) {
      let d = q.az - p.az;
      d = ((d + 540) % 360) - 180;
      const steps = Math.floor(Math.abs(d) / 8);
      for (let s = 1; s <= steps; s++) {
        out.push(project({ alt: CLAMP_ALT, az: p.az + (d * s) / (steps + 1) }, R));
      }
    }
  }
  return out;
}

const fmt = (v: number) => Math.round(v * 100) / 100;

/** SVG path data for a polyline; segments entirely well below the horizon are dropped. */
export function linePath(points: HorizontalPoint[], R: number, minAlt = -10): string {
  let d = '';
  let pen = false;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    if (a.alt <= minAlt && b.alt <= minAlt) {
      pen = false;
      continue;
    }
    if (!pen) {
      const [ax, ay] = project(a, R);
      d += `M${fmt(ax)} ${fmt(ay)}`;
      pen = true;
    }
    const [bx, by] = project(b, R);
    d += `L${fmt(bx)} ${fmt(by)}`;
  }
  return d;
}

type V3 = [number, number, number];
const vec = ({ alt, az }: HorizontalPoint): V3 => {
  const ca = Math.cos(alt * DEG);
  return [ca * Math.cos(az * DEG), ca * Math.sin(az * DEG), Math.sin(alt * DEG)];
};
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Do great-circle arcs a-b and c-d intersect? (arcs shorter than 180°) */
function arcsCross(a: V3, b: V3, c: V3, d: V3): boolean {
  const n1 = cross(a, b);
  const n2 = cross(c, d);
  const x = cross(n1, n2);
  if (dot(x, x) < 1e-18) return false;
  for (const p of [x, [-x[0], -x[1], -x[2]] as V3]) {
    if (dot(cross(a, p), n1) > 0 && dot(cross(p, b), n1) > 0 && dot(cross(c, p), n2) > 0 && dot(cross(p, d), n2) > 0) {
      return true;
    }
  }
  return false;
}

/**
 * Is the nadir inside the spherical region bounded by `rings`? Counts ring
 * crossings along the arc from `outside` (a point known to be outside, e.g.
 * the galactic pole for the Milky Way) to the nadir, via the horizon point
 * below `outside` so each leg stays shorter than 180°.
 */
export function nadirInside(rings: HorizontalPoint[][], outside: HorizontalPoint): boolean {
  const nadir: V3 = [0, 0, -1];
  const a = vec(outside);
  const mid = vec({ alt: 0, az: outside.az });
  const legs: [V3, V3][] = [
    [a, mid],
    [mid, nadir],
  ];
  let n = 0;
  for (const ring of rings) {
    for (let i = 0; i < ring.length; i++) {
      const p = vec(ring[i]);
      const q = vec(ring[(i + 1) % ring.length]);
      for (const [s, e] of legs) if (arcsCross(s, e, p, q)) n++;
    }
  }
  return n % 2 === 1;
}

/**
 * SVG path data for closed rings, filled with the even-odd rule.
 * Planar even-odd treats the nadir (pinned to the outer clamp ring) as outside.
 * When the region really contains the nadir — e.g. the Milky Way passing
 * overhead, which then also passes underfoot — an enclosing ring flips parity.
 */
export function ringsPath(rings: HorizontalPoint[][], R: number, outside?: HorizontalPoint): string {
  let d = '';
  for (const ring of rings) {
    const pts = projectPoints(ring, R, true);
    d += pts.map(([x, y], i) => `${i ? 'L' : 'M'}${fmt(x)} ${fmt(y)}`).join('') + 'Z';
  }
  if (outside && nadirInside(rings, outside)) {
    const r = R * 1.6;
    d += `M${-r} ${-r}H${r}V${r}H${-r}Z`;
  }
  return d;
}
