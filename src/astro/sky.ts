// Astronomy layer: turns (UTC instant, observer location) into horizontal
// coordinates for every object the poster draws. All heavy lifting
// (precession, nutation, sidereal time, ephemerides) is done by
// Astronomy Engine; this module only orchestrates and packages results.

import {
  Body,
  Equator,
  Horizon,
  Illumination,
  MakeTime,
  MoonPhase,
  Observer,
  RotateVector,
  Rotation_ECL_EQJ,
  Rotation_EQD_HOR,
  Rotation_EQJ_HOR,
  SunPosition,
  Vector,
  type AstroTime,
  type RotationMatrix,
} from 'astronomy-engine';
import catalog from '../data/sky.json';
import artCatalog from '../data/art.json';

export type HorizontalPoint = { alt: number; az: number };
export type Star = HorizontalPoint & { mag: number; bv: number };
export type Polyline = HorizontalPoint[];

export type PlanetName = 'Mercury' | 'Venus' | 'Mars' | 'Jupiter' | 'Saturn';
export type BodyPosition = HorizontalPoint & { name: PlanetName | 'Sun' | 'Moon'; mag?: number };

export type Twilight = 'day' | 'civil' | 'nautical' | 'astronomical' | 'night';

export interface SkyInput {
  utc: Date;
  latitude: number;
  longitude: number;
  /** Local clock time of `utc` in hours (e.g. 18.1). Enables `dayCurve`. */
  localHour?: number;
}

export interface Sky {
  stars: Star[];
  constellations: { id: string; lines: Polyline[] }[];
  labels: { id: string; names: Record<string, string>; rank: number; pos: HorizontalPoint }[];
  /** IAU constellation boundaries, as closed polylines. */
  bounds: Polyline[];
  /** Constellation illustrations with their three anchor stars (image pixel -> sky). */
  figures: { id: string; file: string; w: number; h: number; anchors: { px: number; py: number; pos: HorizontalPoint }[] }[];
  milkyWay: Polyline[][]; // level -> rings
  galacticPole: HorizontalPoint; // north galactic pole, outside every Milky Way level
  grid: { meridians: Polyline[]; parallels: Polyline[]; pole: HorizontalPoint };
  ecliptic: Polyline;
  sun: BodyPosition;
  moon: BodyPosition & { phaseAngle: number; illuminated: number };
  planets: BodyPosition[];
  twilight: Twilight;
  /** Sun altitude (deg) every 15 minutes of the local day, from 00:00 to 24:00 (97 values). */
  dayCurve: number[];
  zodiac: ZodiacSign;
}

const DEG = Math.PI / 180;

type Cat = {
  stars: [number, number, number, number][];
  lines: Record<string, [number, number][][]>;
  names: Record<string, { n: Record<string, string>; rank: number; c: [number, number] }>;
  milkyWay: [number, number][][][];
  bounds: Record<string, [number, number][][]>;
};
const CAT = catalog as unknown as Cat;
const ART = artCatalog as unknown as Record<string, { file: string; w: number; h: number; a: [number, number, number, number][] }>;

/** Converts equatorial (RA°, Dec°) in the frame of `rot` to altitude/azimuth. */
export function toHorizontal(
  raDeg: number,
  decDeg: number,
  rot: RotationMatrix,
  time: AstroTime,
): HorizontalPoint {
  const cd = Math.cos(decDeg * DEG);
  const v = new Vector(cd * Math.cos(raDeg * DEG), cd * Math.sin(raDeg * DEG), Math.sin(decDeg * DEG), time);
  const h = RotateVector(rot, v);
  // HOR frame: x = north, y = west, z = zenith. Azimuth runs north -> east.
  const alt = Math.asin(Math.max(-1, Math.min(1, h.z))) / DEG;
  const az = ((Math.atan2(-h.y, h.x) / DEG) % 360 + 360) % 360;
  return { alt, az };
}

export function twilightFor(sunAlt: number): Twilight {
  if (sunAlt > -0.833) return 'day';
  if (sunAlt > -6) return 'civil';
  if (sunAlt > -12) return 'nautical';
  if (sunAlt > -18) return 'astronomical';
  return 'night';
}

export const ZODIAC = [
  { id: 'Ari', en: 'Aries', zh: '白羊座' },
  { id: 'Tau', en: 'Taurus', zh: '金牛座' },
  { id: 'Gem', en: 'Gemini', zh: '双子座' },
  { id: 'Cnc', en: 'Cancer', zh: '巨蟹座' },
  { id: 'Leo', en: 'Leo', zh: '狮子座' },
  { id: 'Vir', en: 'Virgo', zh: '处女座' },
  { id: 'Lib', en: 'Libra', zh: '天秤座' },
  { id: 'Sco', en: 'Scorpio', zh: '天蝎座' },
  { id: 'Sgr', en: 'Sagittarius', zh: '射手座' },
  { id: 'Cap', en: 'Capricorn', zh: '摩羯座' },
  { id: 'Aqr', en: 'Aquarius', zh: '水瓶座' },
  { id: 'Psc', en: 'Pisces', zh: '双鱼座' },
] as const;
export type ZodiacSign = (typeof ZODIAC)[number];

/** Tropical (Western astrology) sign from the Sun's ecliptic longitude of date. */
export function zodiacFor(time: AstroTime): ZodiacSign {
  const elon = SunPosition(time).elon;
  return ZODIAC[Math.floor((((elon % 360) + 360) % 360) / 30)];
}

/** Catalog polylines (RA°, Dec°) for one constellation; used by the legend. */
export function constellationFigure(id: string): [number, number][][] {
  return CAT.lines[id] ?? [];
}

const PLANETS: [Body, PlanetName][] = [
  [Body.Mercury, 'Mercury'],
  [Body.Venus, 'Venus'],
  [Body.Mars, 'Mars'],
  [Body.Jupiter, 'Jupiter'],
  [Body.Saturn, 'Saturn'],
];

export function computeSky({ utc, latitude, longitude, localHour }: SkyInput): Sky {
  const time = MakeTime(utc);
  const observer = new Observer(latitude, longitude, 0);
  const rotJ = Rotation_EQJ_HOR(time, observer); // J2000 catalog -> horizon
  const rotD = Rotation_EQD_HOR(time, observer); // equator of date -> horizon
  const hj = (ra: number, dec: number) => toHorizontal(ra, dec, rotJ, time);
  const hd = (ra: number, dec: number) => toHorizontal(ra, dec, rotD, time);

  const stars: Star[] = [];
  for (const [ra, dec, mag, bv] of CAT.stars) {
    const p = hj(ra, dec);
    if (p.alt > 0) stars.push({ ...p, mag, bv });
  }

  const constellations = Object.entries(CAT.lines).map(([id, lines]) => ({
    id,
    lines: lines.map((l) => l.map(([ra, dec]) => hj(ra, dec))),
  }));

  const labels = Object.entries(CAT.names).map(([id, n]) => ({
    id,
    names: n.n,
    rank: n.rank,
    pos: hj(n.c[0], n.c[1]),
  }));

  const milkyWay = CAT.milkyWay.map((level) =>
    level.map((ring) => ring.map(([ra, dec]) => hj(ra, dec))),
  );

  // Equatorial grid (equator of date): hour circles every 1h, parallels every 15°.
  const meridians: Polyline[] = [];
  for (let h = 0; h < 24; h++) {
    const line: Polyline = [];
    for (let dec = -88; dec <= 88; dec += 2) line.push(hd(h * 15, dec));
    meridians.push(line);
  }
  const parallels: Polyline[] = [];
  for (let dec = -75; dec <= 75; dec += 15) {
    const line: Polyline = [];
    for (let ra = 0; ra <= 360; ra += 2) line.push(hd(ra, dec));
    parallels.push(line);
  }
  const pole = hd(0, latitude >= 0 ? 90 : -90);

  // Ecliptic (J2000 mean ecliptic) rotated into J2000 equatorial, then horizon.
  const rotE = Rotation_ECL_EQJ();
  const ecliptic: Polyline = [];
  for (let lon = 0; lon <= 360; lon += 2) {
    const v = RotateVector(rotE, new Vector(Math.cos(lon * DEG), Math.sin(lon * DEG), 0, time));
    const ra = Math.atan2(v.y, v.x) / DEG;
    const dec = Math.asin(v.z) / DEG;
    ecliptic.push(hj(ra, dec));
  }

  const bodyPos = (body: Body) => {
    const eq = Equator(body, time, observer, true, true);
    return hd(eq.ra * 15, eq.dec);
  };

  const sun: BodyPosition = { name: 'Sun', ...bodyPos(Body.Sun) };
  const moon = {
    name: 'Moon' as const,
    ...bodyPos(Body.Moon),
    phaseAngle: MoonPhase(time),
    illuminated: Illumination(Body.Moon, time).phase_fraction,
  };
  const planets: BodyPosition[] = PLANETS.map(([b, name]) => ({
    name,
    mag: Illumination(b, time).mag,
    ...bodyPos(b),
  }));

  return {
    stars,
    constellations,
    labels,
    bounds: Object.values(CAT.bounds).flatMap((rings) => rings.map((ring) => ring.map(([ra, dec]) => hj(ra, dec)))),
    figures: Object.entries(ART).map(([id, f]) => ({
      id,
      file: f.file,
      w: f.w,
      h: f.h,
      anchors: f.a.map(([px, py, ra, dec]) => ({ px, py, pos: hj(ra, dec) })),
    })),
    milkyWay,
    galacticPole: hj(192.85948, 27.12825),
    grid: { meridians, parallels, pole },
    ecliptic,
    sun,
    moon,
    planets,
    twilight: twilightFor(sun.alt),
    dayCurve: localHour === undefined ? [] : sunDayCurve(utc, observer, localHour),
    zodiac: zodiacFor(time),
  };
}

/** Sun altitude through the local civil day of `utc`, sampled every 15 minutes. */
function sunDayCurve(utc: Date, observer: Observer, localHour: number): number[] {
  const out: number[] = [];
  for (let i = 0; i <= 96; i++) {
    const t = MakeTime(new Date(utc.getTime() + (i / 4 - localHour) * 3600_000));
    const eq = Equator(Body.Sun, t, observer, true, true);
    out.push(Horizon(t, observer, eq.ra, eq.dec).altitude);
  }
  return out;
}

export type MoonPhaseName =
  | 'new'
  | 'waxingCrescent'
  | 'firstQuarter'
  | 'waxingGibbous'
  | 'full'
  | 'waningGibbous'
  | 'lastQuarter'
  | 'waningCrescent';

/** Phase name from the Moon's ecliptic phase angle (0 = new, 180 = full). */
export function moonPhaseName(angle: number): MoonPhaseName {
  const names: MoonPhaseName[] = [
    'new',
    'waxingCrescent',
    'firstQuarter',
    'waxingGibbous',
    'full',
    'waningGibbous',
    'lastQuarter',
    'waningCrescent',
  ];
  return names[Math.floor((((angle + 22.5) % 360) + 360) % 360 / 45)];
}
