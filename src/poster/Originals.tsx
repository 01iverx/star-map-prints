// Star Map Prints' own poster elements (not found on typical star-map shops):
//  - ClockRing: a 24-hour day-and-night dial around the sky. The band is lit by the
//    real Sun altitude through that day (day, twilight, night), with sunrise, sunset
//    and the moment itself marked. Morning sits on the east (left) side, like the sky.
//  - OrbitRing: an orbit around the sky that shows where the Sun, Moon and every
//    planet stood, including the ones below the horizon (drawn hollow).
//  - DecoFrame: an art-deco frame with stepped corner brackets and star clasps.

import type { Sky } from '../astro/sky';
import type { ResolvedStyle } from './config';
import type { Layout } from './layout';
import { moonLitPath } from './moon';
import { posterWords, upper, type Lang } from '../i18n';

const f2 = (v: number) => Math.round(v * 100) / 100;
const DEG = Math.PI / 180;
/** Point at radius r, angle a (degrees clockwise from the top). */
const polar = (r: number, a: number): [number, number] => [r * Math.sin(a * DEG), -r * Math.cos(a * DEG)];
/** Text rotation along a ring that never leaves text upside down. */
const upright = (a: number) => {
  const n = ((a % 360) + 360) % 360;
  return n > 90 && n < 270 ? n - 180 : n;
};
const STAR = 'M0 -5L1.3 -1.3L5 0L1.3 1.3L0 5L-1.3 1.3L-5 0L-1.3 -1.3Z';

function annulusSegment(r1: number, r2: number, a1: number, a2: number): string {
  const [x1, y1] = polar(r2, a1);
  const [x2, y2] = polar(r2, a2);
  const [x3, y3] = polar(r1, a2);
  const [x4, y4] = polar(r1, a1);
  const large = a2 - a1 > 180 ? 1 : 0;
  return `M${f2(x1)} ${f2(y1)}A${r2} ${r2} 0 ${large} 1 ${f2(x2)} ${f2(y2)}L${f2(x3)} ${f2(y3)}A${r1} ${r1} 0 ${large} 0 ${f2(x4)} ${f2(y4)}Z`;
}

/** Local hour -> dial angle: noon at the top, 06:00 on the left (east), 18:00 on the right. */
const hourAngle = (h: number) => (h - 12) * 15;

const lightOf = (alt: number) => (alt > -0.833 ? 0.55 : alt > -6 ? 0.32 : alt > -12 ? 0.17 : alt > -18 ? 0.07 : 0);

/** Times (hours) where the Sun crosses the horizon, rising (+1) or setting (-1). */
function crossings(curve: number[]): { h: number; dir: 1 | -1 }[] {
  const out: { h: number; dir: 1 | -1 }[] = [];
  const H0 = -0.833;
  for (let i = 1; i < curve.length; i++) {
    const a = curve[i - 1] - H0;
    const b = curve[i] - H0;
    if ((a < 0 && b >= 0) || (a >= 0 && b < 0)) {
      out.push({ h: (i - 1 + a / (a - b)) / 4, dir: b > a ? 1 : -1 });
    }
  }
  return out;
}

const hhmm = (h: number) => {
  const m = Math.round(h * 60) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};

export function ClockRing({ sky, L, rs, lang, font, localHour }: { sky: Sky; L: Layout; rs: ResolvedStyle; lang: Lang; font: string; localHour: number }) {
  const { accent: a, ink } = rs.palette;
  const P = posterWords(lang);
  const b1 = L.Ri + 7; // band inner edge
  const b2 = L.Ri + 27; // band outer edge
  const num = (b2 + L.Ro) / 2 + 1;
  const curve = sky.dayCurve;

  // One path per run of equal light, so the band has no seams.
  const band = [];
  for (let i = 0; i < 96; ) {
    const o = lightOf((curve[i] + curve[i + 1]) / 2);
    let j = i + 1;
    while (j < 96 && lightOf((curve[j] + curve[j + 1]) / 2) === o) j++;
    if (o > 0) band.push(<path key={i} d={annulusSegment(b1, b2, hourAngle(i / 4), hourAngle(j / 4))} fill={a} opacity={o} />);
    i = j;
  }

  let ticks = '';
  for (let q = 0; q < 96; q++) {
    const len = q % 12 === 0 ? 7 : q % 4 === 0 ? 4.5 : 2;
    const [x1, y1] = polar(b2, hourAngle(q / 4));
    const [x2, y2] = polar(b2 + len, hourAngle(q / 4));
    ticks += `M${f2(x1)} ${f2(y1)}L${f2(x2)} ${f2(y2)}`;
  }

  const [mx1, my1] = polar(L.Ri, hourAngle(localHour));
  const [mx2, my2] = polar(L.Ro + 2, hourAngle(localHour));
  const [dx, dy] = polar(L.Ro + 10, hourAngle(localHour));

  return (
    <g>
      <circle r={L.Ro} fill="none" stroke={a} strokeWidth={rs.stroke(1)} />
      <circle r={b2} fill="none" stroke={a} strokeWidth={rs.stroke(0.6)} opacity={0.8} />
      <circle r={b1} fill="none" stroke={a} strokeWidth={rs.stroke(0.6)} opacity={0.8} />
      <g>{band}</g>
      <path d={ticks} stroke={a} strokeWidth={rs.stroke(0.6)} fill="none" />
      <g fill={a} fontFamily={font} fontSize={rs.type(9.5)} textAnchor="middle">
        {Array.from({ length: 24 }, (_, h) => {
          const [x, y] = polar(num, hourAngle(h));
          return (
            <text key={h} transform={`translate(${f2(x)} ${f2(y)}) rotate(${f2(upright(hourAngle(h)))})`} dy="0.35em" fontWeight={h % 6 === 0 ? 600 : 400} opacity={h % 3 === 0 ? 1 : 0.7}>
              {String(h).padStart(2, '0')}
            </text>
          );
        })}
      </g>
      {/* sunrise / sunset, written just outside the dial */}
      <g fill={ink} fontFamily={font} fontSize={rs.type(8)} letterSpacing={1.2} textAnchor="middle" opacity={0.85}>
        {crossings(curve).map(({ h, dir }) => {
          const ang = hourAngle(h);
          // Keep the label clear of the moment marker when the two times are close.
          const gap = ang - hourAngle(localHour);
          const la = Math.abs(gap) < 9 ? hourAngle(localHour) + (gap < 0 ? -9 : 9) : ang;
          const [x, y] = polar(L.Ro + 15, la);
          const [t1x, t1y] = polar(b1, ang);
          const [t2x, t2y] = polar(b2, ang);
          return (
            <g key={h}>
              <path d={`M${f2(t1x)} ${f2(t1y)}L${f2(t2x)} ${f2(t2y)}`} stroke={ink} strokeWidth={rs.stroke(0.9)} />
              <text transform={`translate(${f2(x)} ${f2(y)}) rotate(${f2(upright(la))})`} dy="0.35em">
                {upper(dir > 0 ? P.sunrise : P.sunset, lang)} {hhmm(h)}
              </text>
            </g>
          );
        })}
      </g>
      {/* the moment */}
      <path d={`M${f2(mx1)} ${f2(my1)}L${f2(mx2)} ${f2(my2)}`} stroke={a} strokeWidth={rs.stroke(1.4)} />
      <path d={STAR} transform={`translate(${f2(dx)} ${f2(dy)}) scale(1.1)`} fill={a} />
      <circle r={L.Ri} fill="none" stroke={a} strokeWidth={rs.stroke(1.6)} />
      <text y={-L.Ri + 16} textAnchor="middle" fontFamily={font} fontSize={rs.type(8.5)} letterSpacing={2} fill={ink} opacity={0.6}>
        {P.winds[0]}
      </text>
    </g>
  );
}

export function OrbitRing({ sky, L, rs, lang, font }: { sky: Sky; L: Layout; rs: ResolvedStyle; lang: Lang; font: string }) {
  const { accent: a, ink, paper } = rs.palette;
  const P = posterWords(lang);
  const rO = (L.Ri + L.Ro) / 2;

  let ticks = '';
  for (let d = 0; d < 360; d += 5) {
    const len = d % 45 === 0 ? 6 : d % 15 === 0 ? 3.5 : 2;
    const [x1, y1] = polar(L.Ro, -d);
    const [x2, y2] = polar(L.Ro - len, -d);
    ticks += `M${f2(x1)} ${f2(y1)}L${f2(x2)} ${f2(y2)}`;
  }

  // Chart azimuth runs counter-clockwise on screen (east is on the left).
  const bodies = [
    { key: 'Sun', name: P.bodies.Sun, az: sky.sun.az, up: sky.sun.alt > 0 },
    { key: 'Moon', name: P.bodies.Moon, az: sky.moon.az, up: sky.moon.alt > 0 },
    ...sky.planets.map((p) => ({ key: p.name, name: P.bodies[p.name], az: p.az, up: p.alt > 0 })),
  ].map((b) => ({ ...b, ang: -b.az }));

  // Spread labels so neighbours never overlap (greedy, around the circle).
  const GAP = 8.5;
  const sorted = [...bodies].sort((x, y) => (((x.ang % 360) + 360) % 360) - (((y.ang % 360) + 360) % 360));
  const labelAng = new Map<string, number>();
  let prev = -Infinity;
  for (const b of sorted) {
    const n = ((b.ang % 360) + 360) % 360;
    const at = Math.max(n, prev + GAP);
    labelAng.set(b.key, at);
    prev = at;
  }

  const cardinals: [number, string][] = [
    [0, P.north],
    [-90, P.east],
    [180, P.south],
    [90, P.west],
  ];

  return (
    <g>
      <circle r={L.Ro} fill="none" stroke={a} strokeWidth={rs.stroke(1)} />
      <path d={ticks} stroke={a} strokeWidth={rs.stroke(0.6)} fill="none" />
      <circle r={rO} fill="none" stroke={a} strokeWidth={rs.stroke(0.7)} strokeDasharray="1.5 4" strokeLinecap="round" opacity={0.85} />
      <circle r={L.Ri} fill="none" stroke={a} strokeWidth={rs.stroke(1.6)} />
      <g fill={a} fontFamily={font} fontSize={rs.type(8.5)} letterSpacing={2} textAnchor="middle" fontWeight={600}>
        {cardinals.map(([ang, w]) => {
          const [x, y] = polar(L.Ro + 13, ang);
          return (
            <text key={ang} transform={`translate(${f2(x)} ${f2(y)}) rotate(${f2(upright(ang))})`} dy="0.35em">
              {upper(w, lang)}
            </text>
          );
        })}
      </g>
      {bodies.map((b) => {
        const [x, y] = polar(rO, b.ang);
        const la = labelAng.get(b.key)!;
        const [lx, ly] = polar(L.Ri + 6, la);
        const glyph =
          b.key === 'Sun' ? (
            <>
              <circle r={6.5} fill={paper} stroke={a} strokeWidth={rs.stroke(1.1)} />
              <circle r={2} fill={a} />
            </>
          ) : b.key === 'Moon' ? (
            <>
              <circle r={6} fill={paper} stroke={ink} strokeWidth={rs.stroke(0.7)} />
              <path d={moonLitPath(6, Math.min(sky.moon.phaseAngle, 360 - sky.moon.phaseAngle))} fill={ink} />
            </>
          ) : (
            <>
              <circle r={4.6} fill={paper} stroke={ink} strokeWidth={rs.stroke(0.7)} />
              <circle r={2.2} fill={b.up ? ink : paper} stroke={ink} strokeWidth={rs.stroke(0.5)} />
            </>
          );
        return (
          <g key={b.key}>
            <g transform={`translate(${f2(x)} ${f2(y)})`} opacity={b.up ? 1 : 0.55}>
              {glyph}
            </g>
            <text
              transform={`translate(${f2(lx)} ${f2(ly)}) rotate(${f2(upright(la))})`}
              dy="0.35em"
              textAnchor="middle"
              fontFamily={font}
              fontSize={rs.type(6.8)}
              letterSpacing={0.8}
              fill={ink}
              opacity={b.up ? 0.9 : 0.5}
              stroke={paper}
              strokeWidth={2.4}
              paintOrder="stroke"
            >
              {upper(b.name, lang)}
            </text>
          </g>
        );
      })}
    </g>
  );
}

export function DecoFrame({ L, rs }: { L: Layout; rs: ResolvedStyle }) {
  const { accent: a, paper } = rs.palette;
  const i = L.inset;
  const W = L.W;
  const H = L.H;
  const corner = (x: number, y: number, sx: number, sy: number) => {
    const o1 = 12;
    const o2 = 20;
    const L1 = 64;
    const L2 = 34;
    return (
      <g key={`${x}${y}`}>
        <path d={`M${x + sx * o1} ${y + sy * (o1 + L1)}V${y + sy * o1}H${x + sx * (o1 + L1)}`} fill="none" stroke={a} strokeWidth={rs.stroke(1.6)} />
        <path d={`M${x + sx * o2} ${y + sy * (o2 + L2)}V${y + sy * o2}H${x + sx * (o2 + L2)}`} fill="none" stroke={a} strokeWidth={rs.stroke(0.7)} />
        <path d="M0 -3.5L3.5 0L0 3.5L-3.5 0Z" transform={`translate(${x + sx * o1} ${y + sy * o1})`} fill={a} />
      </g>
    );
  };
  const clasp = (y: number) => (
    <g transform={`translate(${W / 2} ${y})`}>
      <rect x={-22} y={-4} width={44} height={8} fill={paper} />
      <path d="M-20 0H-9M9 0H20" stroke={a} strokeWidth={rs.stroke(0.7)} />
      <path d={STAR} fill={a} transform="scale(1.2)" />
    </g>
  );
  return (
    <g>
      <rect x={i} y={i} width={W - 2 * i} height={H - 2 * i} fill="none" stroke={a} strokeWidth={rs.stroke(0.9)} />
      {corner(i, i, 1, 1)}
      {corner(W - i, i, -1, 1)}
      {corner(i, H - i, 1, -1)}
      {corner(W - i, H - i, -1, -1)}
      {clasp(i)}
      {clasp(H - i)}
    </g>
  );
}
