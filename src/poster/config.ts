// Poster configuration, colour system and output profiles.

export type RingId = 'plain' | 'compass' | 'heritage' | 'clock' | 'orbit';
export type FrameId = 'none' | 'hairline' | 'bold' | 'double' | 'deco';
export type TextLayout = 'centered' | 'editorial';
export type SealColor = 'theme' | 'cinnabar';
export type SealScript = 'zhuan' | 'kai';
export type ThemeId = 'midnight' | 'noir' | 'navy' | 'emerald' | 'dusk' | 'bordeaux' | 'champagne' | 'ivory';
export type FontId = 'serif' | 'sans';
import { LANGS, defaultWords, type Lang } from '../i18n';

export type PosterLang = Lang;
export type ProfileId = 'screen' | 'photo' | 'press' | 'home';

export interface Palette {
  paper: string; // background
  ink: string; // stars, text
  line: string; // grid, constellation lines
  accent: string; // frame, rings, title
  milky: string; // Milky Way tint
}

export interface Theme {
  id: ThemeId;
  dark: boolean;
  /** Screen/photo/press palette. */
  base: Palette;
  /** Ink-saving light palette for home printers (white paper, dark ink). */
  paperPrint: Palette;
}

export const THEMES: Theme[] = [
  {
    id: 'midnight',
    dark: true,
    base: { paper: '#0e121a', ink: '#f5f2ea', line: '#c6ccd8', accent: '#f5f2ea', milky: '#dfe5f2' },
    paperPrint: { paper: '#ffffff', ink: '#111723', line: '#5a6375', accent: '#111723', milky: '#7b8597' },
  },
  {
    id: 'noir',
    dark: true,
    base: { paper: '#0b0b0d', ink: '#f1e8d3', line: '#b9a87d', accent: '#d5bd86', milky: '#e8d9b4' },
    paperPrint: { paper: '#ffffff', ink: '#17150f', line: '#7a6a45', accent: '#8a6c33', milky: '#9c8a62' },
  },
  {
    id: 'navy',
    dark: true,
    base: { paper: '#0f1b2e', ink: '#f2ede1', line: '#aeb9cb', accent: '#e3d09f', milky: '#dbe3f0' },
    paperPrint: { paper: '#ffffff', ink: '#0f1b2e', line: '#56657c', accent: '#7d6634', milky: '#7c8aa0' },
  },
  {
    id: 'emerald',
    dark: true,
    base: { paper: '#0d1c18', ink: '#efe9da', line: '#a9bcb3', accent: '#cdb57e', milky: '#d7e6df' },
    paperPrint: { paper: '#ffffff', ink: '#0d1c18', line: '#536b62', accent: '#7f6a3a', milky: '#7d948b' },
  },
  {
    // Our own: deep plum night with rose-gold ink.
    id: 'dusk',
    dark: true,
    base: { paper: '#1b1422', ink: '#f6ede8', line: '#cbb5c0', accent: '#dba893', milky: '#ead6dc' },
    paperPrint: { paper: '#ffffff', ink: '#2a1d2c', line: '#6f5a68', accent: '#9a5d48', milky: '#8f7b88' },
  },
  {
    // Deep wine with champagne gold.
    id: 'bordeaux',
    dark: true,
    base: { paper: '#2a0e17', ink: '#f7ebe0', line: '#d2b4ab', accent: '#e2c48f', milky: '#f0dcd2' },
    paperPrint: { paper: '#ffffff', ink: '#3a121e', line: '#7a525b', accent: '#8a6a30', milky: '#9a7f86' },
  },
  {
    // Champagne gold paper with espresso ink and antique-bronze accents.
    id: 'champagne',
    dark: false,
    base: { paper: '#e6d5b0', ink: '#2a2015', line: '#6b5737', accent: '#7c5a22', milky: '#8a7146' },
    paperPrint: { paper: '#ffffff', ink: '#2a2015', line: '#6b5737', accent: '#7c5a22', milky: '#8a7146' },
  },
  {
    id: 'ivory',
    dark: false,
    base: { paper: '#f3eee4', ink: '#1b2130', line: '#5d6678', accent: '#8b6d3a', milky: '#7d8698' },
    paperPrint: { paper: '#ffffff', ink: '#1b2130', line: '#5d6678', accent: '#8b6d3a', milky: '#7d8698' },
  },
];

export const themeById = (id: ThemeId) => THEMES.find((t) => t.id === id) ?? THEMES[0];

/**
 * Output profiles adapt the same design to how it will be reproduced.
 * Thin, faint artwork that looks fine on a backlit screen disappears in ink,
 * and large dark areas behave differently on photo paper, offset press and
 * office printers, so each profile sets physical minimums and palette rules.
 */
export interface OutputProfile {
  id: ProfileId;
  /** Minimum line width in millimetres on the printed sheet. */
  minStrokeMm: number;
  /** Minimum star dot diameter in millimetres. */
  minDotMm: number;
  /** Lowest opacity used for fine artwork (grid, faint lines). */
  opacityFloor: number;
  /** Darkest allowed background, 0..255 per channel (avoid crushed blacks). */
  blackLift: number;
  /** Use the light ink-saving palette. */
  lightPaper: boolean;
  /** Bleed added around the trim size, in millimetres. */
  bleedMm: number;
  cropMarks: boolean;
  dpi: number;
}

export const PROFILES: Record<ProfileId, OutputProfile> = {
  // Phones, monitors, social sharing.
  screen: { id: 'screen', minStrokeMm: 0, minDotMm: 0, opacityFloor: 0, blackLift: 0, lightPaper: false, bleedMm: 0, cropMarks: false, dpi: 150 },
  // Photo lab (silver halide / inkjet photo paper): keeps shadows from plugging.
  photo: { id: 'photo', minStrokeMm: 0.12, minDotMm: 0.18, opacityFloor: 0.3, blackLift: 10, lightPaper: false, bleedMm: 0, cropMarks: false, dpi: 300 },
  // Print shop (offset / large-format): bleed, crop marks, halftone-safe minimums.
  press: { id: 'press', minStrokeMm: 0.1, minDotMm: 0.2, opacityFloor: 0.4, blackLift: 6, lightPaper: false, bleedMm: 3, cropMarks: true, dpi: 300 },
  // Office / home printer: white paper, dark ink, no full-page ink flood.
  home: { id: 'home', minStrokeMm: 0.15, minDotMm: 0.22, opacityFloor: 0.45, blackLift: 0, lightPaper: true, bleedMm: 0, cropMarks: false, dpi: 300 },
};

export interface PrintSize {
  id: string;
  label: string;
  w: number; // mm, portrait
  h: number;
  /** Unit for the preview ruler (default cm). */
  unit?: 'cm' | 'in';
}

export const SIZES: PrintSize[] = [
  // Small desk / shelf frames (7", 8", 10" photo frames in China; IKEA 13 × 18).
  { id: '13x18', label: '13 × 18 cm', w: 130, h: 180 },
  { id: '15x20', label: '15 × 20 cm', w: 150, h: 200 },
  { id: '20x25', label: '20 × 25 cm', w: 200, h: 250 },
  { id: '30x40', label: '30 × 40 cm', w: 300, h: 400 },
  { id: '45x60', label: '45 × 60 cm', w: 450, h: 600 },
  { id: '50x70', label: '50 × 70 cm', w: 500, h: 700 },
  { id: 'a5', label: 'A5 · 14.8 × 21 cm', w: 148, h: 210 },
  { id: 'a4', label: 'A4 · 21 × 29.7 cm', w: 210, h: 297 },
  { id: 'a3', label: 'A3 · 29.7 × 42 cm', w: 297, h: 420 },
  { id: 'a2', label: 'A2 · 42 × 59.4 cm', w: 420, h: 594 },
  { id: '5x7', label: '5 × 7 in', w: 127, h: 177.8, unit: 'in' },
  { id: '8x10', label: '8 × 10 in', w: 203.2, h: 254, unit: 'in' },
  { id: '12x16', label: '12 × 16 in', w: 304.8, h: 406.4, unit: 'in' },
  { id: '18x24', label: '18 × 24 in', w: 457.2, h: 609.6, unit: 'in' },
];

export const sizeById = (id: string) => SIZES.find((s) => s.id === id) ?? SIZES[0];

/**
 * Limits for a custom size (mm). The layouts are drawn for portrait sheets: the chart has a
 * fixed share of the width and the words sit below it, so a sheet squarer than 1 : 1.25 has no
 * room for them, and one taller than 1 : 1.5 leaves an empty band. Below 10 cm the 6 pt type
 * floor crowds the labels; above 1 m the export gets huge (and Safari lowers its dpi).
 */
export const CUSTOM_LIMITS = { minW: 100, maxW: 1000, minRatio: 1.25, maxRatio: 1.5 };
export type CustomSizeIssue = 'tooSmall' | 'tooLarge' | 'tooSquare' | 'tooTall';

export function customSizeIssue(w: number, h: number): CustomSizeIssue | null {
  const L = CUSTOM_LIMITS;
  if (!(w >= L.minW)) return 'tooSmall';
  if (!(w <= L.maxW)) return 'tooLarge';
  const r = h / w;
  if (!(r >= L.minRatio - 1e-9)) return 'tooSquare';
  if (!(r <= L.maxRatio + 1e-9)) return 'tooTall';
  return null;
}

const cm = (mm: number) => String(Math.round(mm) / 10);

/** The sheet for a config: a preset, or the custom size when `sizeId` is 'custom'. */
export function printSize(c: Pick<PosterConfig, 'sizeId' | 'customSize'>): PrintSize {
  if (c.sizeId !== 'custom') return sizeById(c.sizeId);
  const { w, h } = c.customSize;
  // Always valid in practice (the UI only commits valid sizes); fall back to the default if not.
  if (customSizeIssue(w, h)) return SIZES.find((s) => s.id === '30x40')!;
  return { id: 'custom', label: `${cm(w)} × ${cm(h)} cm`, w, h };
}

export interface Layers {
  constellations: boolean;
  constellationNames: boolean;
  boundaries: boolean; // IAU constellation boundaries
  figures: boolean; // constellation illustrations
  starSign: boolean; // highlight the date's star sign in the sky
  grid: boolean;
  milkyWay: boolean;
  ecliptic: boolean;
  bodies: boolean; // Sun, Moon, planets
  bodyLabels: boolean;
  trueColor: boolean; // tint stars by B-V colour index
  glow: boolean;
}

export interface PosterConfig {
  // Moment & place
  date: string; // YYYY-MM-DD, local civil date at the birthplace
  time: string; // HH:mm
  timeZone: string; // IANA
  latitude: number;
  longitude: number;
  placeLabel: string;
  // Words
  title: string;
  subtitle: string;
  /** False until the user edits title or message; until then they follow the poster language. */
  wordsEdited: boolean;
  locationLine: string; // '' = auto
  dateLine: string; // '' = auto
  showCoordinates: boolean;
  posterLang: PosterLang;
  // Design
  ring: RingId;
  frame: FrameId;
  textLayout: TextLayout;
  /** Optional designer's mark: a small seal and "Designed by …" in the corner. */
  showSignature: boolean;
  signature: string;
  /** Add a small seal beside the signature. */
  showSeal: boolean;
  /** Seal colour: the poster's accent (default) or traditional cinnabar red. */
  sealColor: SealColor;
  /** Seal lettering: small seal script (篆书) or regular script (楷书). */
  sealScript: SealScript;
  legend: boolean;
  theme: ThemeId;
  font: FontId;
  magLimit: number;
  layers: Layers;
  // Print
  sizeId: string; // a SIZES id, or 'custom'
  customSize: { w: number; h: number }; // mm, used when sizeId is 'custom'
  profile: ProfileId;
}

/** The parts of a design that a preset sets together. */
export type DesignParts = Pick<PosterConfig, 'ring' | 'frame' | 'legend' | 'theme' | 'font' | 'textLayout'>;
export type DesignId =
  | 'atlas' | 'classic' | 'heritage' | 'noir' | 'minimal' | 'observatory' | 'ivory' | 'modern'
  | 'twilight' | 'orrery' | 'aurora' | 'solstice';

const C = 'centered' as const;
const E = 'editorial' as const;
export const DESIGNS: { id: DesignId; parts: DesignParts }[] = [
  { id: 'atlas', parts: { ring: 'compass', frame: 'hairline', legend: true, theme: 'midnight', font: 'serif', textLayout: C } },
  { id: 'classic', parts: { ring: 'plain', frame: 'bold', legend: false, theme: 'midnight', font: 'serif', textLayout: C } },
  { id: 'heritage', parts: { ring: 'heritage', frame: 'double', legend: false, theme: 'navy', font: 'serif', textLayout: C } },
  { id: 'noir', parts: { ring: 'compass', frame: 'double', legend: false, theme: 'noir', font: 'serif', textLayout: C } },
  { id: 'observatory', parts: { ring: 'heritage', frame: 'hairline', legend: true, theme: 'emerald', font: 'serif', textLayout: C } },
  { id: 'ivory', parts: { ring: 'compass', frame: 'hairline', legend: false, theme: 'ivory', font: 'serif', textLayout: C } },
  { id: 'minimal', parts: { ring: 'plain', frame: 'none', legend: false, theme: 'midnight', font: 'sans', textLayout: C } },
  { id: 'modern', parts: { ring: 'plain', frame: 'hairline', legend: true, theme: 'noir', font: 'sans', textLayout: E } },
  { id: 'twilight', parts: { ring: 'clock', frame: 'deco', legend: false, theme: 'dusk', font: 'serif', textLayout: E } },
  { id: 'orrery', parts: { ring: 'orbit', frame: 'hairline', legend: true, theme: 'navy', font: 'serif', textLayout: C } },
  { id: 'aurora', parts: { ring: 'orbit', frame: 'deco', legend: false, theme: 'emerald', font: 'sans', textLayout: E } },
  { id: 'solstice', parts: { ring: 'clock', frame: 'double', legend: false, theme: 'ivory', font: 'serif', textLayout: C } },
];

/** The preset the config matches exactly, if any. */
export function matchDesign(c: PosterConfig): DesignId | null {
  const d = DESIGNS.find(({ parts }) => (Object.keys(parts) as (keyof DesignParts)[]).every((k) => parts[k] === c[k]));
  return d ? d.id : null;
}

/** Switches poster language; untouched default words follow it. */
export function withPosterLang(c: PosterConfig, lang: PosterLang): PosterConfig {
  const next = { ...c, posterLang: lang };
  // The sample place is translated too, as long as it is still the sample.
  if (LANGS.some((l) => defaultWords(l.id).place === c.placeLabel)) next.placeLabel = defaultWords(lang).place;
  if (c.wordsEdited) return next;
  const { title, subtitle } = defaultWords(lang);
  return { ...next, title, subtitle };
}

export const DEFAULT_CONFIG: PosterConfig = {
  date: '2026-10-24',
  time: '18:06',
  timeZone: 'Asia/Shanghai',
  latitude: 22.5431,
  longitude: 114.0579,
  placeLabel: 'Shenzhen, Guangdong, China',
  title: 'A Moment in the Universe',
  subtitle: 'Your story begins at this moment',
  wordsEdited: false,
  locationLine: '',
  dateLine: '',
  showCoordinates: true,
  posterLang: 'en',
  ring: 'compass',
  frame: 'hairline',
  legend: true,
  textLayout: 'centered',
  theme: 'midnight',
  font: 'serif',
  showSignature: false,
  signature: '',
  showSeal: false,
  sealColor: 'theme',
  sealScript: 'zhuan',
  magLimit: 5.8,
  layers: {
    constellations: true,
    constellationNames: false,
    boundaries: false,
    figures: false,
    starSign: false,
    grid: true,
    milkyWay: true,
    ecliptic: true,
    bodies: true,
    bodyLabels: false,
    trueColor: false,
    glow: true,
  },
  sizeId: '30x40',
  customSize: { w: 250, h: 350 },
  profile: 'screen',
};

// --- colour utilities --------------------------------------------------------

const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const toHex = (rgb: number[]) =>
  '#' + rgb.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');

/** Raises every channel to at least `floor`, preserving hue as far as possible. */
export function liftBlack(color: string, floor: number): string {
  if (floor <= 0) return color;
  const rgb = hex(color);
  const min = Math.min(...rgb);
  if (min >= floor) return color;
  const k = (255 - floor) / 255;
  return toHex(rgb.map((v) => floor + v * k));
}

export interface ResolvedStyle {
  palette: Palette;
  dark: boolean;
  profile: OutputProfile;
  /** Converts a millimetre minimum into poster units (poster width = 1000 units). */
  unitsPerMm: number;
  stroke: (w: number) => number;
  opacity: (o: number) => number;
  dot: (r: number) => number;
  /** Font size with a 6 pt physical floor, so fine labels stay legible on small sheets. */
  type: (size: number) => number;
}

const MIN_TYPE_PT = 6;

export function resolveStyle(theme: Theme, profile: OutputProfile, widthMm: number): ResolvedStyle {
  const unitsPerMm = 1000 / widthMm;
  const light = profile.lightPaper;
  const p = light ? theme.paperPrint : theme.base;
  const palette = { ...p, paper: liftBlack(p.paper, profile.blackLift) };
  return {
    palette,
    dark: light ? false : theme.dark,
    profile,
    unitsPerMm,
    stroke: (w) => Math.max(w, profile.minStrokeMm * unitsPerMm),
    opacity: (o) => Math.max(o, profile.opacityFloor),
    dot: (r) => Math.max(r, (profile.minDotMm / 2) * unitsPerMm),
    type: (size) => Math.max(size, MIN_TYPE_PT * (25.4 / 72) * unitsPerMm),
  };
}
