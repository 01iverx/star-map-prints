import { forwardRef, memo, type ReactNode } from 'react';
import type { Sky, HorizontalPoint } from '../astro/sky';
import { constellationFigure, moonPhaseName } from '../astro/sky';
import { linePath, project, ringsPath } from '../astro/projection';
import {
  PROFILES,
  resolveStyle,
  sizeById,
  themeById,
  type Layers,
  type PosterConfig,
  type ResolvedStyle,
  type FrameId,
  type RingId,
} from './config';
import { computeLayout, fitFontSize, type Layout } from './layout';
import { moonLitPath } from './moon';
import { ClockRing, DecoFrame, OrbitRing } from './Originals';
import { Signature } from './Signature';
import { formatCoordinates, formatMoment } from './format';
import { cjkFamilies, langInfo, posterWords, upper, type Lang } from '../i18n';

/** Font stacks for a typeface and poster language; the CJK face matches the language's glyph forms. */
export function fontStacks(font: 'serif' | 'sans', lang: Lang) {
  const [serifCjk, sansCjk] = cjkFamilies(lang);
  const stack =
    font === 'serif'
      ? `'Cormorant Garamond', '${serifCjk}', 'Noto Serif SC', 'Songti SC', serif`
      : `'Jost', '${sansCjk}', 'Noto Sans SC', 'PingFang SC', sans-serif`;
  return { display: stack, body: stack, label: `'Jost', '${sansCjk}', 'Noto Sans SC', 'PingFang SC', sans-serif` };
}

const f2 = (v: number) => Math.round(v * 100) / 100;
const STAR4 = 'M0 -5L1.3 -1.3L5 0L1.3 1.3L0 5L-1.3 1.3L-5 0L-1.3 -1.3Z';

// ---------------------------------------------------------------------------
// Sky disc (memoised: it only depends on the sky, design and output profile)

const BV_COLORS: [number, string][] = [
  [-0.3, '#a9bfff'],
  [0.0, '#d3ddff'],
  [0.3, '#f6f4ff'],
  [0.6, '#fff5e8'],
  [1.0, '#ffe3c0'],
  [1.5, '#ffcf9a'],
  [9, '#ffbf7a'],
];
const bvColor = (bv: number) => BV_COLORS.find(([t]) => bv <= t)![1];

function starRadius(mag: number, limit: number, k: number) {
  const t = Math.min(1, Math.max(0, (limit - mag) / (limit + 1.5)));
  return k * (0.55 + 4.6 * Math.pow(t, 1.75));
}

interface DiscProps {
  sky: Sky;
  R: number;
  layers: Layers;
  magLimit: number;
  rs: ResolvedStyle;
  lang: Lang;
  uid: string;
  /** Constellation illustrations as data URLs, by file name (loaded on demand). */
  art?: Record<string, string> | null;
}

/**
 * Affine matrix [a b c d e f] taking image pixels to chart coordinates, solved from the
 * three anchor stars. Null when the figure is mostly below the horizon or degenerate.
 */
export function figureMatrix(anchors: { px: number; py: number; pos: HorizontalPoint }[], R: number): number[] | null {
  if (anchors.length < 3 || anchors.filter((a) => a.pos.alt > -8).length < 2) return null;
  const [p0, p1, p2] = anchors;
  const q = anchors.map((a) => project(a.pos, R));
  const det = (p1.px - p0.px) * (p2.py - p0.py) - (p2.px - p0.px) * (p1.py - p0.py);
  if (Math.abs(det) < 1e-6) return null;
  const solve = (v0: number, v1: number, v2: number) => {
    const a = ((v1 - v0) * (p2.py - p0.py) - (v2 - v0) * (p1.py - p0.py)) / det;
    const b = ((v2 - v0) * (p1.px - p0.px) - (v1 - v0) * (p2.px - p0.px)) / det;
    return [a, b, v0 - a * p0.px - b * p0.py];
  };
  const [a, cc, e] = solve(q[0][0], q[1][0], q[2][0]);
  const [b, d, f] = solve(q[0][1], q[1][1], q[2][1]);
  // Reject wildly stretched images (anchors squeezed near the horizon clamp).
  const scale = Math.sqrt(Math.abs(a * d - b * cc));
  if (!Number.isFinite(scale) || scale > 3 * (R / 375)) return null;
  return [a, b, cc, d, e, f];
}

const SkyDisc = memo(function SkyDisc({ sky, R, layers, magLimit, rs, lang, uid, art }: DiscProps) {
  const { palette: c } = rs;
  const k = R / 375;
  const clip = `clip-${uid}`;
  const glow = `glow-${uid}`;
  const artTint = `art-${uid}`;
  const signTint = `sign-${uid}`;
  // The star sign of the date: its constellation is drawn in the accent colour.
  const sign = layers.starSign ? sky.constellations.find((x) => x.id === sky.zodiac.id) : undefined;
  const signLabel = sign ? sky.labels.find((l) => l.id === sky.zodiac.id) : undefined;
  const signUp = !!sign && sign.lines.some((l) => l.some((p) => p.alt > 0));
  const useColor = layers.trueColor && rs.dark;

  const stars = sky.stars.filter((s) => s.mag <= magLimit);
  const bright = layers.glow ? stars.filter((s) => s.mag < 1.3) : [];

  const sunPt = project(sky.sun, R);
  const moonPt = project(sky.moon, R);
  const moonR = 8.5 * k;
  const sunAngle = (Math.atan2(sunPt[1] - moonPt[1], sunPt[0] - moonPt[0]) * 180) / Math.PI;
  const litAngle = Math.min(sky.moon.phaseAngle, 360 - sky.moon.phaseAngle);

  const visible = (p: HorizontalPoint, m = 0) => p.alt > m;
  const P = posterWords(lang);
  const LABEL_FONT = fontStacks('sans', lang).label;

  return (
    <g>
      <defs>
        <clipPath id={clip}>
          <circle r={R} />
        </clipPath>
        {/* Constellation art is grey-on-black; turn its brightness into ink-coloured alpha. */}
        <filter id={artTint} colorInterpolationFilters="sRGB">
          <feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0.7 0.7 0.7 0 -0.08" result="lum" />
          <feFlood floodColor={c.ink} result="ink" />
          <feComposite in="ink" in2="lum" operator="in" />
        </filter>
        <filter id={signTint} colorInterpolationFilters="sRGB">
          <feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0.7 0.7 0.7 0 -0.08" result="lum" />
          <feFlood floodColor={c.accent} result="ink" />
          <feComposite in="ink" in2="lum" operator="in" />
        </filter>
        <radialGradient id={glow}>
          <stop offset="0" stopColor={c.ink} stopOpacity={0.55} />
          <stop offset="0.35" stopColor={c.ink} stopOpacity={0.16} />
          <stop offset="1" stopColor={c.ink} stopOpacity={0} />
        </radialGradient>
      </defs>
      <g clipPath={`url(#${clip})`}>
        <circle r={R} fill={c.paper} />
        {layers.milkyWay && (
          <g fill={c.milky} fillRule="evenodd">
            {sky.milkyWay.map((rings, i) => (
              <path key={i} d={ringsPath(rings, R, sky.galacticPole)} opacity={rs.dark ? 0.045 : 0.06} />
            ))}
          </g>
        )}
        {layers.grid && (
          <g
            fill="none"
            stroke={c.line}
            strokeWidth={rs.stroke(0.6)}
            strokeDasharray={`${f2(rs.stroke(0.6) * 1.6)} ${f2(rs.stroke(0.6) * 3.4)}`}
            strokeLinecap="round"
            opacity={rs.opacity(0.45)}
          >
            {sky.grid.meridians.map((l, i) => (
              <path key={`m${i}`} d={linePath(l, R)} />
            ))}
            {sky.grid.parallels.map((l, i) => (
              <path key={`p${i}`} d={linePath(l, R)} />
            ))}
          </g>
        )}
        {layers.ecliptic && (
          <path
            d={linePath(sky.ecliptic, R)}
            fill="none"
            stroke={c.accent}
            strokeWidth={rs.stroke(0.9)}
            strokeDasharray={`${f2(6 * k)} ${f2(4 * k)}`}
            opacity={rs.opacity(0.55)}
          />
        )}
        {layers.starSign && art && (() => {
          // The star sign's own illustration, drawn stronger than the rest, in the accent colour.
          const f = sky.figures.find((x) => x.id === sky.zodiac.id);
          const m = f && art[f.file] && figureMatrix(f.anchors, R);
          return m ? (
            <image href={art[f!.file]} width={f!.w} height={f!.h} transform={`matrix(${m.map(f2).join(' ')})`} preserveAspectRatio="none" filter={`url(#${signTint})`} opacity={rs.dark ? 0.5 : 0.42} />
          ) : null;
        })()}
        {layers.figures && art && (
          <g opacity={rs.dark ? 0.30 : 0.25}>
            {sky.figures.filter((f) => !(sign && f.id === sky.zodiac.id)).map((f) => {
              const src = art[f.file];
              const m = src && figureMatrix(f.anchors, R);
              if (!m) return null;
              // Tint each image on its own, so one image's black ground never hides another.
              return (
                <image
                  key={f.id}
                  href={src}
                  width={f.w}
                  height={f.h}
                  transform={`matrix(${m.map(f2).join(' ')})`}
                  preserveAspectRatio="none"
                  filter={`url(#${artTint})`}
                />
              );
            })}
          </g>
        )}
        {layers.boundaries && (
          <g fill="none" stroke={c.line} strokeWidth={rs.stroke(0.5)} strokeDasharray={`${f2(3.5 * k)} ${f2(2.5 * k)}`} opacity={rs.opacity(0.42)}>
            {sky.bounds.map((ring, i) => (
              <path key={i} d={linePath(ring, R, -4)} />
            ))}
          </g>
        )}
        {layers.constellations && (
          <g fill="none" stroke={c.ink} strokeWidth={rs.stroke(0.75)} strokeLinecap="round" strokeLinejoin="round" opacity={rs.opacity(0.62)}>
            {sky.constellations.map((con) => (
              <path key={con.id} d={con.lines.map((l) => linePath(l, R, -15)).join('')} />
            ))}
          </g>
        )}
        {sign && signUp && (
          <g>
            <path
              d={sign.lines.map((l) => linePath(l, R, -15)).join('')}
              fill="none"
              stroke={c.accent}
              strokeWidth={rs.stroke(1.6 * k)}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <g fill={c.accent}>
              {Array.from(new Map(sign.lines.flat().filter((p) => p.alt > 0).map((p) => [`${p.alt.toFixed(3)},${p.az.toFixed(3)}`, p])).values()).map((p, i) => {
                const [x, y] = project(p, R);
                return <circle key={i} cx={f2(x)} cy={f2(y)} r={f2(2.4 * k)} />;
              })}
            </g>
          </g>
        )}
        {bright.map((s, i) => {
          const [x, y] = project(s, R);
          return <circle key={`g${i}`} cx={f2(x)} cy={f2(y)} r={f2(starRadius(s.mag, magLimit, k) * 4.2)} fill={`url(#${glow})`} />;
        })}
        <g fill={c.ink}>
          {stars.map((s, i) => {
            const [x, y] = project(s, R);
            return (
              <circle
                key={i}
                cx={f2(x)}
                cy={f2(y)}
                r={f2(rs.dot(starRadius(s.mag, magLimit, k)))}
                fill={useColor ? bvColor(s.bv) : undefined}
                opacity={s.mag > 5 ? 0.8 : undefined}
              />
            );
          })}
        </g>
        {signLabel && signUp && (() => {
          // Name it at its label anchor, or at its brightest visible point if the anchor has set.
          const pts = sign!.lines.flat().filter((p) => p.alt > 0);
          const at = signLabel.pos.alt > 4 ? signLabel.pos : pts.reduce((a, b) => (b.alt > a.alt ? b : a), pts[0]);
          const [x, y] = project(at, R);
          const P = posterWords(lang);
          return (
            <g fill={c.accent} fontFamily={LABEL_FONT} textAnchor="middle" stroke={c.paper} strokeWidth={2.6 * k} paintOrder="stroke" strokeLinejoin="round">
              <path d={STAR4} transform={`translate(${f2(x)} ${f2(y - 17 * k)}) scale(${f2(0.9 * k)})`} stroke="none" />
              <text x={f2(x)} y={f2(y)} fontSize={f2(rs.type(10 * k))} letterSpacing={f2(2.4 * k)} fontWeight={600}>
                {upper(P.zodiac[sky.zodiac.id], lang)}
              </text>
            </g>
          );
        })()}
        {layers.constellationNames && (
          // Names sized by prominence (rank 1 = the great constellations), with a paper halo
          // so they stay legible over lines and stars.
          <g fill={c.ink} fontFamily={LABEL_FONT} textAnchor="middle" stroke={c.paper} strokeWidth={2.2 * k} paintOrder="stroke" strokeLinejoin="round">
            {sky.labels
              // The highlighted star sign carries its own (accent) label; don't name it twice.
              .filter((l) => visible(l.pos, 5) && !(signLabel && signUp && l.id === signLabel.id))
              .map((l) => {
                const [x, y] = project(l.pos, R);
                const size = [0, 8.6, 7.2, 6.2][l.rank] ?? 6.2;
                const cjk = !!langInfo(lang).cjk;
                return (
                  <text
                    key={l.id}
                    x={f2(x)}
                    y={f2(y)}
                    fontSize={f2(rs.type(size * k))}
                    letterSpacing={f2((cjk ? 0.6 : l.rank === 1 ? 2.2 : 1.4) * k)}
                    fontWeight={l.rank === 1 ? 500 : 400}
                    opacity={rs.opacity(l.rank === 1 ? 0.82 : l.rank === 2 ? 0.66 : 0.5)}
                  >
                    {upper(l.names[lang] ?? l.names.en, lang)}
                  </text>
                );
              })}
          </g>
        )}
        {layers.bodies && (
          <g>
            {sky.planets.filter((p) => visible(p)).map((p) => {
              const [x, y] = project(p, R);
              return (
                <g key={p.name} transform={`translate(${f2(x)} ${f2(y)})`}>
                  <circle r={2.6 * k} fill={c.ink} />
                  <circle r={5 * k} fill="none" stroke={c.ink} strokeWidth={rs.stroke(0.5)} opacity={rs.opacity(0.6)} />
                  {layers.bodyLabels && (
                    <text x={8 * k} y={2.6 * k} fontFamily={LABEL_FONT} fontSize={rs.type(7.5 * k)} letterSpacing={1.2 * k} fill={c.ink} opacity={0.85}>
                      {upper(P.bodies[p.name], lang)}
                    </text>
                  )}
                </g>
              );
            })}
            {visible(sky.sun, -1) && (
              <g transform={`translate(${f2(sunPt[0])} ${f2(sunPt[1])})`}>
                <circle r={9 * k} fill="none" stroke={c.accent} strokeWidth={rs.stroke(1.2)} />
                <circle r={2.4 * k} fill={c.accent} />
              </g>
            )}
            {visible(sky.moon, -1) && (
              <g transform={`translate(${f2(moonPt[0])} ${f2(moonPt[1])})`}>
                <circle r={moonR} fill={c.ink} opacity={0.16} />
                <path d={moonLitPath(moonR, litAngle)} fill={c.ink} transform={`rotate(${f2(sunAngle)})`} />
                {layers.bodyLabels && (
                  <text x={moonR + 5 * k} y={2.6 * k} fontFamily={LABEL_FONT} fontSize={rs.type(7.5 * k)} letterSpacing={1.2 * k} fill={c.ink} opacity={0.85}>
                    {upper(P.bodies.Moon, lang)}
                  </text>
                )}
              </g>
            )}
          </g>
        )}
      </g>
    </g>
  );
});

// ---------------------------------------------------------------------------
// Rings and frames per style

/** Tangential label rotation that never leaves text upside down (bottom half is flipped). */
const ringRotation = (az: number) => (az > 90 && az < 270 ? 180 - az : -az);

const CARDINALS: Record<number, 'north' | 'east' | 'south' | 'west'> = { 0: 'north', 90: 'east', 180: 'south', 270: 'west' };

function DegreeRing({ R, rs, lang, fontFamily, size = 11 }: { R: number; rs: ResolvedStyle; lang: Lang; fontFamily: string; size?: number }) {
  const items: ReactNode[] = [];
  for (let a = 0; a < 360; a += 10) {
    const card = CARDINALS[a];
    const x = -R * Math.sin((a * Math.PI) / 180);
    const y = -R * Math.cos((a * Math.PI) / 180);
    items.push(
      <text
        key={a}
        transform={`translate(${f2(x)} ${f2(y)}) rotate(${ringRotation(a)})`}
        dy="0.35em"
        textAnchor="middle"
        fontWeight={card ? 600 : 400}
        fontSize={rs.type(card ? size * 1.02 : size)}
        letterSpacing={card ? size * 0.12 : 0}
      >
        {card ? upper(posterWords(lang)[card], lang) : `${a}°`}
      </text>,
    );
  }
  return (
    <g fill={rs.palette.accent} fontFamily={fontFamily}>
      {items}
    </g>
  );
}

function Ticks({ r1, r2, step, rs, width }: { r1: number; r2: number; step: number; rs: ResolvedStyle; width: number }) {
  let d = '';
  for (let a = 0; a < 360; a += step) {
    const s = Math.sin((a * Math.PI) / 180);
    const co = Math.cos((a * Math.PI) / 180);
    d += `M${f2(-r1 * s)} ${f2(-r1 * co)}L${f2(-r2 * s)} ${f2(-r2 * co)}`;
  }
  return <path d={d} stroke={rs.palette.accent} strokeWidth={rs.stroke(width)} fill="none" />;
}


function ChartRings({ ring, L, rs, lang, fonts }: { ring: RingId; L: Layout; rs: ResolvedStyle; lang: Lang; fonts: { display: string; body: string } }) {
  const a = rs.palette.accent;
  if (ring === 'plain') {
    return <circle r={L.Ri} fill="none" stroke={a} strokeWidth={rs.stroke(3.2)} />;
  }
  if (ring === 'compass') {
    const mid = (L.Ro + L.Ri) / 2;
    return (
      <g>
        <circle r={L.Ro} fill="none" stroke={a} strokeWidth={rs.stroke(1.3)} />
        <circle r={L.Ri} fill="none" stroke={a} strokeWidth={rs.stroke(1.8)} />
        <Ticks r1={L.Ri} r2={L.Ri + 4} step={2} rs={rs} width={0.6} />
        <DegreeRing R={mid + 2} rs={rs} lang={lang} fontFamily={fonts.body} size={11.5} />
      </g>
    );
  }
  // heritage: degree labels, graduated scale, 16-wind compass ring, sky disc
  const r1 = L.Ro - 26; // inner edge of degree band
  const r2 = r1 - 14; // inner edge of tick band
  const r3 = L.Ri + 2;
  return (
    <g>
      <circle r={L.Ro} fill="none" stroke={a} strokeWidth={rs.stroke(1)} />
      <DegreeRing R={L.Ro - 13} rs={rs} lang={lang} fontFamily={fonts.body} size={10} />
      <circle r={r1} fill="none" stroke={a} strokeWidth={rs.stroke(0.9)} />
      <Ticks r1={r1} r2={r1 - 4} step={1} rs={rs} width={0.45} />
      <Ticks r1={r1} r2={r1 - 8} step={5} rs={rs} width={0.6} />
      <Ticks r1={r1} r2={r2} step={10} rs={rs} width={0.8} />
      <circle r={r2} fill="none" stroke={a} strokeWidth={rs.stroke(0.9)} />
      <g fill={a} fontFamily={fonts.body} fontSize={rs.type(langInfo(lang).cjk ? 9 : 9.5)} letterSpacing={1} textAnchor="middle">
        {posterWords(lang).winds.map((w, i) => {
          const az = i * 22.5;
          const rr = (r2 + r3) / 2;
          const x = -rr * Math.sin((az * Math.PI) / 180);
          const y = -rr * Math.cos((az * Math.PI) / 180);
          return (
            <text key={w} transform={`translate(${f2(x)} ${f2(y)}) rotate(${ringRotation(az)})`} dy="0.35em" fontWeight={i % 4 === 0 ? 600 : 400}>
              {w}
            </text>
          );
        })}
      </g>
      <circle r={r3} fill="none" stroke={a} strokeWidth={rs.stroke(0.6)} />
      <circle r={L.Ri} fill="none" stroke={a} strokeWidth={rs.stroke(1.8)} />
    </g>
  );
}

function Frame({ frame, L, rs }: { frame: FrameId; L: Layout; rs: ResolvedStyle }) {
  const a = rs.palette.accent;
  const i = L.inset;
  if (frame === 'none') return null;
  if (frame === 'deco') return <DecoFrame L={L} rs={rs} />;
  if (frame === 'bold') {
    return <rect x={i} y={i} width={L.W - 2 * i} height={L.H - 2 * i} fill="none" stroke={a} strokeWidth={rs.stroke(3.2)} />;
  }
  if (frame === 'hairline') {
    return <rect x={i} y={i} width={L.W - 2 * i} height={L.H - 2 * i} fill="none" stroke={a} strokeWidth={rs.stroke(1.3)} />;
  }
  return (
    <g fill="none" stroke={a}>
      <rect x={i} y={i} width={L.W - 2 * i} height={L.H - 2 * i} strokeWidth={rs.stroke(2.2)} />
      <rect x={i + 7} y={i + 7} width={L.W - 2 * i - 14} height={L.H - 2 * i - 14} strokeWidth={rs.stroke(0.8)} />
    </g>
  );
}

// ---------------------------------------------------------------------------
// Atlas legend

function Legend({ sky, L, rs, lang, magLimit }: { sky: Sky; L: Layout; rs: ResolvedStyle; lang: Lang; magLimit: number }) {
  const P = posterWords(lang);
  const u = (x: string) => upper(x, lang);
  const LABEL_FONT = fontStacks('sans', lang).label;
  const c = rs.palette;
  const left = L.inset + 90;
  const right = L.W - L.inset - 90;
  const top = L.inset + 42;
  const label = { fontFamily: LABEL_FONT, fill: c.ink, textAnchor: 'middle' as const, letterSpacing: 1.6 };
  // Small labels have a 6 pt floor on small sheets; keep each heading at least that big so
  // it never ends up smaller than the label under it (and no bigger, so the legend stays compact).
  const small = rs.type(8.5);
  const head = Math.max(11, small);

  // Star sign figure, normalised into a 78 x 52 box (RA increases to the left).
  const fig = constellationFigure(sky.zodiac.id);
  const pts = fig.flat();
  const ra0 = pts.length ? pts[0][0] : 0;
  const unwrap = (ra: number) => ((ra - ra0 + 540) % 360) - 180;
  const xs = pts.map(([ra, dec]) => -unwrap(ra) * Math.cos((dec * Math.PI) / 180));
  const ys = pts.map(([, dec]) => -dec);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const s = Math.min(78 / (maxX - minX || 1), 52 / (maxY - minY || 1));
  const map = ([ra, dec]: [number, number]) => [
    (-unwrap(ra) * Math.cos((dec * Math.PI) / 180) - (minX + maxX) / 2) * s,
    (-dec - (minY + maxY) / 2) * s,
  ];
  const figPath = fig.map((l) => l.map((p, i) => `${i ? 'L' : 'M'}${map(p).map(f2).join(' ')}`).join('')).join('');
  const figStars = Array.from(new Set(pts.map((p) => p.join(',')))).map((k) => k.split(',').map(Number) as [number, number]);

  const phases = [0, 45, 90, 135, 180, 225, 270, 315];
  const cur = Math.round((((sky.moon.phaseAngle % 360) + 360) % 360) / 45) % 8;
  const phaseKey = moonPhaseName(sky.moon.phaseAngle);

  const mags = [-1, 0, 1, 2, 3, 4, 5];
  return (
    <g>
      {/* Left: stars, constellations, ecliptic */}
      <text x={left} y={top} fontSize={head} {...label}>{u(P.stars)}</text>
      <g fill={c.ink}>
        {mags.map((m, i) => (
          <circle key={m} cx={left - 57 + i * 19} cy={top + 25} r={rs.dot(starRadius(m, Math.max(magLimit, 5.5), 1) * 0.85)} />
        ))}
      </g>
      <text x={left - 57} y={top + 50} fontSize={small} {...label} textAnchor="start" letterSpacing={0.8}>{u(P.brightest)}</text>
      <text x={left + 57} y={top + 50} fontSize={small} {...label} textAnchor="end" letterSpacing={0.8}>{u(P.faintest)}</text>
      <text x={left} y={top + 78} fontSize={head} {...label}>{u(P.constellations)}</text>
      <g transform={`translate(${left} ${top + 98})`}>
        <path d="M-55 -4L-18 6L18 1L52 9" fill="none" stroke={c.ink} strokeWidth={rs.stroke(0.8)} opacity={rs.opacity(0.7)} />
        {[[-55, -4, 2.4], [-18, 6, 1.7], [18, 1, 2.1], [52, 9, 3]].map(([x, y, r]) => (
          <circle key={x} cx={x} cy={y} r={r} fill={c.ink} />
        ))}
      </g>
      <text x={left} y={top + 132} fontSize={head} {...label}>{u(P.ecliptic)}</text>
      <path
        d={`M${left - 58} ${top + 148}Q${left} ${top + 168} ${left + 58} ${top + 148}`}
        fill="none"
        stroke={c.accent}
        strokeWidth={rs.stroke(0.9)}
        strokeDasharray="6 4"
        opacity={rs.opacity(0.8)}
      />

      {/* Right: moon phase, star sign */}
      <text x={right} y={top} fontSize={head} {...label}>{u(P.moonPhase)}</text>
      <g transform={`translate(${right} ${top + 25})`}>
        {phases.map((p, i) => {
          const r = i === cur ? 9 : 4.8;
          const x = (i - 3.5) * 15 + (i < cur ? -8 : i > cur ? 8 : 0);
          return (
            <g key={p} transform={`translate(${f2(x)} 0)`}>
              <circle r={r} fill="none" stroke={c.ink} strokeWidth={rs.stroke(0.6)} />
              <path d={moonLitPath(r, p)} fill={c.ink} />
            </g>
          );
        })}
      </g>
      <text x={right} y={top + 50} fontSize={small} {...label} letterSpacing={0.8}>{u(P.phase[phaseKey])}</text>
      <text x={right} y={top + 78} fontSize={head} {...label}>{u(P.starSign)}</text>
      <g transform={`translate(${right} ${top + 120})`}>
        <path d={figPath} fill="none" stroke={c.ink} strokeWidth={rs.stroke(0.8)} opacity={rs.opacity(0.75)} strokeLinejoin="round" />
        {figStars.map((p, i) => {
          const [x, y] = map(p);
          return <circle key={i} cx={f2(x)} cy={f2(y)} r={1.8} fill={c.ink} />;
        })}
      </g>
      <text x={right} y={top + 166} fontSize={small} {...label} letterSpacing={0.8}>
        {u(P.zodiac[sky.zodiac.id])}
      </text>
    </g>
  );
}

// ---------------------------------------------------------------------------

/** Editorial type: a hairline rule, the title left-aligned, details in a right-hand column. */
function EditorialText({ L, rs, lang, fonts, title, subtitle, details, serif, italic }: {
  L: Layout;
  rs: ResolvedStyle;
  lang: Lang;
  fonts: { display: string; body: string };
  title: string;
  subtitle: string;
  details: string[];
  serif: boolean;
  italic?: 'italic';
}) {
  const c = rs.palette;
  const x0 = L.inset + 64;
  const x1 = L.W - L.inset - 64;
  const top = L.cy + L.Ro + (L.H - L.inset - L.cy - L.Ro) * 0.28;
  const colW = 300;
  const leftW = x1 - x0 - colW - 36;
  const shown = serif ? title : upper(title, lang);
  const tSize = fitFontSize(shown, serif ? 44 : 30, leftW, serif ? 0.01 : 0.12);
  const sSize = fitFontSize(subtitle, 18, leftW);
  const tY = top + 26 + tSize * 0.8;
  const lineGap = 21;
  return (
    <g fill={c.ink}>
      <path d={`M${x0} ${f2(top)}H${x1}`} stroke={c.accent} strokeWidth={rs.stroke(0.7)} opacity={0.8} />
      <path d="M0 -5L1.3 -1.3L5 0L1.3 1.3L0 5L-1.3 1.3L-5 0L-1.3 -1.3Z" transform={`translate(${x0} ${f2(top)})`} fill={c.accent} />
      {title && (
        <text x={x0} y={f2(tY)} fontFamily={fonts.display} fontSize={f2(tSize)} letterSpacing={f2(tSize * (serif ? 0.01 : 0.12))} fontWeight={serif ? 500 : 400} fill={c.accent}>
          {shown}
        </text>
      )}
      {subtitle && (
        <text x={x0} y={f2(tY + 16 + sSize)} fontFamily={fonts.body} fontSize={f2(sSize)} fontStyle={italic} fontWeight={serif ? 400 : 300} letterSpacing={0.6}>
          {subtitle}
        </text>
      )}
      <path d={`M${x1 - colW - 18} ${f2(top + 22)}V${f2(top + 30 + lineGap * Math.max(3, details.length))}`} stroke={c.line} strokeWidth={rs.stroke(0.5)} opacity={0.5} />
      <g fontFamily={fonts.body} fontSize={rs.type(serif ? 12.5 : 11.5)} letterSpacing={serif ? 2.2 : 1.8} fontWeight={serif ? 500 : 400} textAnchor="end">
        {details.map((line, i) => (
          <text key={i} x={x1} y={f2(top + 40 + i * lineGap)}>
            {line}
          </text>
        ))}
      </g>
    </g>
  );
}

function CropMarks({ W, H, b, slug, color }: { W: number; H: number; b: number; slug: number; color: string }) {
  const len = slug * 0.8;
  const gap = b + slug * 0.15;
  let d = '';
  for (const x of [0, W]) {
    for (const y of [0, H]) {
      const sx = x === 0 ? -1 : 1;
      const sy = y === 0 ? -1 : 1;
      d += `M${x} ${y + sy * gap}L${x} ${y + sy * (gap + len)}`;
      d += `M${x + sx * gap} ${y}L${x + sx * (gap + len)} ${y}`;
    }
  }
  return <path d={d} stroke={color} strokeWidth={0.8} fill="none" />;
}

export interface PosterProps {
  config: PosterConfig;
  sky: Sky;
  /** Overrides the config's output profile (e.g. export uses its own). */
  profileOverride?: PosterConfig['profile'];
  uid?: string;
  /** Seal-script outlines for the designer's seal (loaded on demand by the studio). */
  sealPaths?: string[] | null;
  /** Constellation illustrations as data URLs (loaded on demand by the studio). */
  art?: Record<string, string> | null;
  className?: string;
}

/** Physical page size for a config + profile, in mm (trim + bleed + slug). */
export function pageSizeMm(config: PosterConfig, profileId = config.profile) {
  const size = sizeById(config.sizeId);
  const p = PROFILES[profileId];
  const slug = p.cropMarks ? 8 : 0;
  return { w: size.w + 2 * (p.bleedMm + slug), h: size.h + 2 * (p.bleedMm + slug), trim: size, bleed: p.bleedMm, slug };
}

export const Poster = forwardRef<SVGSVGElement, PosterProps>(function Poster(
  { config, sky, profileOverride, uid = 'p', className, sealPaths, art },
  ref,
) {
  const page = pageSizeMm(config, profileOverride ?? config.profile);
  const profile = PROFILES[profileOverride ?? config.profile];
  const rs = resolveStyle(themeById(config.theme), profile, page.trim.w);
  const L = computeLayout(config.ring, config.legend, page.trim.h / page.trim.w);
  const lang = config.posterLang;
  const fonts = fontStacks(config.font, lang);
  const c = rs.palette;
  const u = rs.unitsPerMm;
  const b = page.bleed * u;
  const slug = page.slug * u;
  const off = b + slug;

  const details = [
    upper(config.locationLine || config.placeLabel, lang),
    upper(config.dateLine || formatMoment(config.date, config.time, lang), lang),
    config.showCoordinates ? formatCoordinates(config.latitude, config.longitude, lang) : '',
  ].filter(Boolean);

  const [hh, mm] = config.time.split(':').map(Number);
  const localHour = (hh || 0) + (mm || 0) / 60;
  const italic = config.font === 'serif' && !/[\u2e80-\u9fff\uac00-\ud7af]/.test(config.subtitle) ? ('italic' as const) : undefined;

  const titleSize = fitFontSize(upper(config.title, lang), config.font === 'serif' ? 34 : 28, L.W - 2 * L.inset - 120, 0.16);
  const subtitleSize = fitFontSize(config.subtitle, 21, L.W - 2 * L.inset - 120);

  return (
    <svg
      ref={ref}
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`${f2(-off)} ${f2(-off)} ${f2(L.W + 2 * off)} ${f2(L.H + 2 * off)}`}
      width={`${f2(page.w)}mm`}
      height={`${f2(page.h)}mm`}
      textRendering="geometricPrecision"
    >
      <style>{'text{font-variant-numeric:lining-nums}'}</style>
      {slug > 0 && <rect x={-off} y={-off} width={L.W + 2 * off} height={L.H + 2 * off} fill="#ffffff" />}
      <rect x={-b} y={-b} width={L.W + 2 * b} height={L.H + 2 * b} fill={c.paper} />
      <Frame frame={config.frame} L={L} rs={rs} />
      {config.legend && <Legend sky={sky} L={L} rs={rs} lang={lang} magLimit={config.magLimit} />}
      <g transform={`translate(${L.cx} ${f2(L.cy)})`}>
        <SkyDisc sky={sky} R={L.Ri} layers={config.layers} magLimit={config.magLimit} rs={rs} lang={lang} uid={uid} art={art} />
        {config.ring === 'clock' ? (
          <ClockRing sky={sky} L={L} rs={rs} lang={lang} font={fonts.body} localHour={localHour} />
        ) : config.ring === 'orbit' ? (
          <OrbitRing sky={sky} L={L} rs={rs} lang={lang} font={fontStacks('sans', lang).label} />
        ) : (
          <ChartRings ring={config.ring} L={L} rs={rs} lang={lang} fonts={fonts} />
        )}
      </g>
      {config.textLayout === 'editorial' ? (
        <EditorialText L={L} rs={rs} lang={lang} fonts={fonts} title={config.title} subtitle={config.subtitle} details={details} serif={config.font === 'serif'} italic={italic} />
      ) : (
      <g textAnchor="middle" fill={c.ink}>
        {config.title && (
          <text x={L.cx} y={f2(L.titleY)} fontFamily={fonts.display} fontSize={f2(titleSize)} letterSpacing={f2(titleSize * 0.16)} fontWeight={500} fill={c.accent}>
            {upper(config.title, lang)}
          </text>
        )}
        {config.subtitle && (
          <text x={L.cx} y={f2(L.subtitleY)} fontFamily={fonts.body} fontSize={f2(subtitleSize)} fontStyle={italic} fontWeight={config.font === 'sans' ? 300 : 400} letterSpacing={1}>
            {config.subtitle}
          </text>
        )}
        <g transform={`translate(${L.cx} ${f2(L.dividerY)})`} fill={c.accent} stroke={c.accent}>
          <path d="M-60 0H-12M12 0H60" strokeWidth={rs.stroke(0.7)} opacity={0.8} />
          <path d="M0 -5L1.3 -1.3L5 0L1.3 1.3L0 5L-1.3 1.3L-5 0L-1.3 -1.3Z" stroke="none" />
        </g>
        <g fontFamily={fonts.body} fontSize={config.font === 'serif' ? 14 : 12.5} letterSpacing={config.font === 'serif' ? 2.6 : 2.2} fontWeight={config.font === 'serif' ? 500 : 400}>
          {details.map((line, i) => (
            <text key={i} x={L.cx} y={f2(L.detailsY + i * 23)}>
              {line}
            </text>
          ))}
        </g>
      </g>
      )}
      {config.showSignature && <Signature name={config.signature} seal={config.showSeal} sealColor={config.sealColor} sealPaths={config.sealScript === 'zhuan' ? sealPaths : null} L={L} rs={rs} lang={lang} />}
      {profile.cropMarks && <CropMarks W={L.W} H={L.H} b={b} slug={slug} color="#000000" />}
    </svg>
  );
});
