import { memo, useCallback, useEffect, useId, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import tzlookup from '@photostructure/tz-lookup';
import { computeSky, moonPhaseName, type Sky } from '../astro/sky';
import { formatUtcOffset, isValidTimeZone, timeZoneOffsetMinutes, zonedTimeToUtc } from '../astro/time';
import {
  DEFAULT_CONFIG,
  withPosterLang,
  PROFILES,
  SIZES,
  printSize,
  customSizeIssue,
  CUSTOM_LIMITS,
  THEMES,
  themeById,
  type Layers,
  type PosterConfig,
  type ProfileId,
  DESIGNS,
  matchDesign,
  type DesignId,
  type DesignParts,
  type FrameId,
  type RingId,
  type TextLayout,
  type SealColor,
  type SealScript,
} from '../poster/config';
import { Poster, pageSizeMm } from '../poster/Poster';
import { formatCoordinates, formatMoment } from '../poster/format';
import { exportPoster, type ExportFormat } from '../export/exporter';
import { LANGS, ensureFont, ensureLangFont, posterWords, type Lang, type UIT } from '../i18n';
import { sealFontSpec, sealText } from '../poster/Signature';
import { SEAL_FONT_CREDIT, sealGlyphs } from '../poster/sealScript';
import { loadConstellationArt } from '../poster/art';
import { PlaceSearch } from './PlaceSearch';
import { Lightbox } from './Lightbox';

type Tab = 'moment' | 'words' | 'design' | 'print';

/** Preview-only mount colour around the poster (never printed). */
const MATS = { white: '#ffffff', cream: '#f4f1ea', grey: '#c8c8c4', black: '#101114', none: '' } as const;
type MatId = keyof typeof MATS;
const MAT_KEY = 'smp.mat';

/**
 * Rulers along the bottom and left of the printed (trim) area, in cm or inches.
 * Positions are percentages of the poster box, so they track the responsive preview.
 */
function Rulers({ page, unit }: { page: ReturnType<typeof pageSizeMm>; unit: 'cm' | 'in' }) {
  const mm = unit === 'in' ? 25.4 : 10;
  const off = page.bleed + page.slug;
  const axis = (len: number, total: number) => {
    const n = Math.floor(len / mm + 1e-6);
    const step = unit === 'in' ? (n <= 10 ? 1 : 2) : n <= 25 ? 5 : 10;
    return Array.from({ length: n + 1 }, (_, i) => ({ i, at: ((off + i * mm) / total) * 100, major: i % step === 0 }));
  };
  const pct = (v: number) => `${v.toFixed(3)}%`;
  return (
    <span className="rulers" aria-hidden="true">
      <span className="ruler ruler-x" style={{ left: pct((off / page.w) * 100), right: pct((off / page.w) * 100) }} />
      {axis(page.trim.w, page.w).map(({ i, at, major }) => (
        <span key={`x${i}`} className={major ? 'tick tick-x major' : 'tick tick-x'} style={{ left: pct(at) }}>
          {major && <span className="tick-label">{i === 0 ? `0 ${unit}` : i}</span>}
        </span>
      ))}
      <span className="ruler ruler-y" style={{ top: pct((off / page.h) * 100), bottom: pct((off / page.h) * 100) }} />
      {axis(page.trim.h, page.h).map(({ i, at, major }) => (
        // The vertical ruler counts up from the bottom edge, like the horizontal one from the left.
        <span key={`y${i}`} className={major ? 'tick tick-y major' : 'tick tick-y'} style={{ top: pct(100 - at) }}>
          {major && i > 0 && <span className="tick-label">{i}</span>}
        </span>
      ))}
    </span>
  );
}

const FORMATS: Record<ProfileId, ExportFormat[]> = {
  screen: ['png', 'svg'],
  photo: ['jpg', 'png'],
  press: ['pdf', 'svg'],
  home: ['pdf', 'png'],
};

const TIME_ZONES: string[] = (() => {
  try {
    return (Intl as unknown as { supportedValuesOf(k: string): string[] }).supportedValuesOf('timeZone');
  } catch {
    return [];
  }
})();

/** A labelled control. Use `group` for sets of buttons: a <label> must wrap one form control only. */
function Field({ label, hint, group, children }: { label: string; hint?: string; group?: boolean; children: ReactNode }) {
  const id = useId();
  if (group) {
    return (
      <div className="field" role="group" aria-labelledby={id}>
        <span className="field-label" id={id}>{label}</span>
        {children}
        {hint && <span className="field-hint">{hint}</span>}
      </div>
    );
  }
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  );
}

const sizeSlug = (c: PosterConfig) => {
  const s = printSize(c);
  return s.id === 'custom' ? `${s.w / 10}x${s.h / 10}cm` : s.id;
};

/**
 * Width and height in cm. Each edit is checked against CUSTOM_LIMITS; only a valid pair
 * reaches the config, so the preview and exports never see an unsupported sheet.
 */
function CustomSize({ t, value, disabled, onCommit, onValidity }: {
  t: UIT;
  value: { w: number; h: number };
  disabled: boolean;
  onCommit: (v: { w: number; h: number }) => void;
  /** Reports whether the typed size is usable, so exports can be held back while it is not. */
  onValidity: (ok: boolean) => void;
}) {
  const [w, setW] = useState(String(value.w / 10));
  const [h, setH] = useState(String(value.h / 10));
  const wMm = Math.round(parseFloat(w) * 10);
  const hMm = Math.round(parseFloat(h) * 10);
  const issue = customSizeIssue(wMm, hMm);
  useEffect(() => {
    if (!issue && (wMm !== value.w || hMm !== value.h)) onCommit({ w: wMm, h: hMm });
  }, [issue, wMm, hMm, value.w, value.h, onCommit]);
  useEffect(() => {
    onValidity(!issue);
  }, [issue, onValidity]);
  // Leaving custom size (unmount) makes the size valid again.
  useEffect(() => () => onValidity(true), [onValidity]);
  const L = CUSTOM_LIMITS;
  const vars = { min: L.minW / 10, max: L.maxW / 10, lo: L.minRatio, hi: L.maxRatio };
  return (
    <div className="field custom-size">
      <div className="custom-size-row">
        <label>
          <span className="field-label">{t('width')}</span>
          <input type="number" inputMode="decimal" min={vars.min} max={vars.max} step={0.1} value={w} disabled={disabled} onChange={(e) => setW(e.target.value)} />
        </label>
        <span className="custom-size-x" aria-hidden="true">×</span>
        <label>
          <span className="field-label">{t('height')}</span>
          <input type="number" inputMode="decimal" step={0.1} value={h} disabled={disabled} onChange={(e) => setH(e.target.value)} />
        </label>
        <span className="custom-size-unit">cm</span>
      </div>
      {issue ? (
        <span className="field-hint error" role="alert">{t(`customIssues.${issue}`, vars)}</span>
      ) : (
        <span className="field-hint">{t('customHint', vars)}</span>
      )}
    </div>
  );
}

/** Number field with a text draft, so it can be cleared or start with "-" while typing. */
function CoordInput({ value, min, max, onCommit }: { value: number; min: number; max: number; onCommit: (v: number) => void }) {
  const [draft, setDraft] = useState(String(value));
  // Sync from outside (e.g. a picked place) without clobbering "22.0" while typing "22.05".
  useEffect(() => setDraft((d) => (parseFloat(d) === value ? d : String(value))), [value]);
  return (
    <input
      type="number"
      step="0.0001"
      min={min}
      max={max}
      value={draft}
      onChange={(e) => {
        setDraft(e.target.value);
        const v = parseFloat(e.target.value);
        if (Number.isFinite(v) && Math.abs(v) <= max) onCommit(v);
      }}
      onBlur={() => setDraft(String(value))}
    />
  );
}

/** Small drawing of a chart ring style. */
function RingIcon({ id }: { id: RingId }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="24" cy="24" r={id === 'heritage' ? 21 : 20} fill="none" stroke="currentColor" strokeWidth={id === 'plain' ? 2 : 0.8} />
      {id === 'compass' && <circle cx="24" cy="24" r="16.5" fill="none" stroke="currentColor" strokeWidth="1.2" />}
      {id === 'heritage' && (
        <>
          <circle cx="24" cy="24" r="17.5" fill="none" stroke="currentColor" strokeWidth="0.6" />
          <circle cx="24" cy="24" r="15" fill="none" stroke="currentColor" strokeWidth="0.6" />
          <circle cx="24" cy="24" r="12.5" fill="none" stroke="currentColor" strokeWidth="1.2" />
        </>
      )}
      {id === 'clock' && (
        <>
          <path d="M6.7 30 A18.5 18.5 0 0 1 41.3 30 L37.5 28.8 A14.5 14.5 0 0 0 10.5 28.8 Z" fill="currentColor" opacity="0.45" />
          <circle cx="24" cy="24" r="14.5" fill="none" stroke="currentColor" strokeWidth="1.2" />
          <path d="M24 9.5V2.5" stroke="currentColor" strokeWidth="1.4" />
        </>
      )}
      {id === 'orbit' && (
        <>
          <circle cx="24" cy="24" r="17.5" fill="none" stroke="currentColor" strokeWidth="0.8" strokeDasharray="1 2.4" />
          <circle cx="24" cy="24" r="14.5" fill="none" stroke="currentColor" strokeWidth="1.2" />
          <circle cx="11.6" cy="11.6" r="2.4" fill="currentColor" />
          <circle cx="40" cy="31" r="1.7" fill="none" stroke="currentColor" strokeWidth="0.8" />
          <circle cx="31" cy="40.5" r="1.4" fill="currentColor" />
        </>
      )}
      {(id === 'compass' || id === 'heritage') && (
        <g stroke="currentColor" strokeWidth="0.7">
          {[0, 45, 90, 135, 180, 225, 270, 315].map((d) => (
            <line key={d} x1="24" y1={id === 'compass' ? 4.5 : 3.5} x2="24" y2={id === 'compass' ? 7 : 6} transform={`rotate(${d} 24 24)`} />
          ))}
        </g>
      )}
    </svg>
  );
}

/** Small drawing of a frame style. */
function FrameIcon({ id }: { id: FrameId }) {
  return (
    <svg viewBox="0 0 36 48" aria-hidden="true">
      <rect x="1" y="1" width="34" height="46" fill="currentColor" opacity="0.08" />
      {id === 'hairline' && <rect x="5" y="5" width="26" height="38" fill="none" stroke="currentColor" strokeWidth="0.7" />}
      {id === 'bold' && <rect x="5" y="5" width="26" height="38" fill="none" stroke="currentColor" strokeWidth="2" />}
      {id === 'double' && (
        <>
          <rect x="4.5" y="4.5" width="27" height="39" fill="none" stroke="currentColor" strokeWidth="1.3" />
          <rect x="7" y="7" width="22" height="34" fill="none" stroke="currentColor" strokeWidth="0.5" />
        </>
      )}
      {id === 'deco' && (
        <g fill="none" stroke="currentColor">
          <rect x="4" y="4" width="28" height="40" strokeWidth="0.5" />
          <path d="M6.5 14V6.5H14M29.5 14V6.5H22M6.5 34V41.5H14M29.5 34V41.5H22" strokeWidth="1.4" />
          <path d="M18 2.2L19.4 4L18 5.8L16.6 4Z" fill="currentColor" stroke="none" />
        </g>
      )}
    </svg>
  );
}

/** One preset rendered for real, small, as a clickable thumbnail. */
const DesignThumb = memo(function DesignThumb({ config, sky, parts, id, label, on, onPick }: {
  config: PosterConfig;
  sky: Sky;
  parts: DesignParts;
  id: DesignId;
  label: string;
  on: boolean;
  onPick: (parts: DesignParts) => void;
}) {
  const preview = useMemo<PosterConfig>(
    () => ({ ...config, ...parts, showSignature: false, magLimit: 4.6, profile: 'screen', layers: { ...config.layers, glow: false, constellationNames: false, bodyLabels: false, figures: false, boundaries: false, starSign: false } }),
    [config, parts],
  );
  return (
    <button type="button" className={on ? 'design on' : 'design'} aria-pressed={on} onClick={() => onPick(parts)}>
      <Poster config={preview} sky={sky} className="design-poster" uid={`d-${id}`} />
      <span>{label}</span>
    </button>
  );
});

function SkyFacts({ sky, t, lang, stars }: { sky: Sky; t: UIT; lang: Lang; stars: number }) {
  const P = posterWords(lang);
  const planets = sky.planets.filter((p) => p.alt > 0).map((p) => P.bodies[p.name]);
  const phase = P.phase[moonPhaseName(sky.moon.phaseAngle)];
  return (
    <div className="facts">
      <h4>{t('skyFacts')}</h4>
      <dl>
        <div>
          <dt>{stars.toLocaleString()}</dt>
          <dd>{t('starsDrawn')}</dd>
        </div>
        <div>
          <dt>{sky.sun.alt.toFixed(1)}°</dt>
          <dd>{t('sunAlt')}</dd>
        </div>
        <div>
          <dt>{Math.round(sky.moon.illuminated * 100)}%</dt>
          <dd>
            {t('moon')} · {phase} {sky.moon.alt < 0 ? '↓' : ''}
          </dd>
        </div>
        <div>
          <dt>{planets.length ? planets.join(t('listSep')) : t('none')}</dt>
          <dd>{t('planetsUp')}</dd>
        </div>
      </dl>
      <p className="note">{t(`twilight.${sky.twilight}`)}</p>
      <p className="note subtle">{t('viewNote')}</p>
    </div>
  );
}

export function Studio({ t, lang }: { t: UIT; lang: Lang }) {
  const [config, setConfig] = useState<PosterConfig>(DEFAULT_CONFIG);
  const [tab, setTab] = useState<Tab>('moment');
  const [busy, setBusy] = useState<ExportFormat | null>(null);
  const [message, setMessage] = useState('');
  const [zoom, setZoom] = useState(false);
  // False while a typed custom size is out of range: the preview keeps the last valid size,
  // so exporting then would silently produce a different sheet than the one typed.
  const [sizeOk, setSizeOk] = useState(true);
  const [mat, setMatState] = useState<MatId>(() => {
    try {
      const v = localStorage.getItem(MAT_KEY);
      return v && v in MATS ? (v as MatId) : 'cream';
    } catch {
      return 'cream';
    }
  });
  const setMat = (m: MatId) => {
    setMatState(m);
    try {
      localStorage.setItem(MAT_KEY, m);
    } catch {
      /* private mode: keep it for this visit only */
    }
  };

  // Seal script outlines, fetched (once, ~21 MB) only when a CJK seal in 篆书 is shown.
  const [seal, setSeal] = useState<{ key: string; paths: string[] | null; state: 'idle' | 'loading' | 'ready' | 'missing' | 'error' }>({ key: '', paths: null, state: 'idle' });
  const sealChars = sealText(config.signature.trim()).join('');
  const wantZhuan = config.showSignature && config.showSeal && config.sealScript === 'zhuan' && /[\u3400-\u9fff\uf900-\ufaff]/.test(sealChars);
  useEffect(() => {
    if (!wantZhuan) return;
    let live = true;
    setSeal((s) => (s.key === sealChars && s.state === 'ready' ? s : { key: sealChars, paths: null, state: 'loading' }));
    const timer = setTimeout(() => {
      sealGlyphs(Array.from(sealChars))
        .then((paths) => live && setSeal({ key: sealChars, paths, state: paths ? 'ready' : 'missing' }))
        .catch(() => live && setSeal({ key: sealChars, paths: null, state: 'error' }));
    }, 250);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [wantZhuan, sealChars]);
  const sealPathsNow = wantZhuan && seal.key === sealChars ? seal.paths : null;

  // Constellation illustrations (~2 MB), fetched once as data URLs so exports embed them.
  const [art, setArt] = useState<Record<string, string> | null>(null);
  useEffect(() => {
    if (!(config.layers.figures || config.layers.starSign) || art) return;
    let live = true;
    loadConstellationArt().then((a) => live && setArt(a)).catch(() => undefined);
    return () => {
      live = false;
    };
  }, [config.layers.figures, config.layers.starSign, art]);

  // The signature and seal use a regular-script (楷书) face; load it when needed.
  useEffect(() => {
    if (config.showSignature) ensureFont(sealFontSpec(config.posterLang));
  }, [config.showSignature, config.posterLang]);
  const current = matchDesign(config);
  const pickDesign = useCallback((parts: DesignParts) => setConfig((c) => ({ ...c, ...parts })), []);
  // Thumbnails only depend on the words and place, not on the design being edited.
  const thumbBase = useMemo(
    () => config,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [config.title, config.subtitle, config.placeLabel, config.locationLine, config.dateLine, config.date, config.time, config.posterLang, config.showCoordinates, config.sizeId, config.customSize],
  );

  // "Browse designs" links elsewhere on the page open the Design tab.
  useEffect(() => {
    const open = () => {
      if (location.hash === '#designs') {
        setTab('design');
        requestAnimationFrame(() => document.getElementById('create')?.scrollIntoView({ behavior: 'smooth' }));
      }
    };
    const onClick = (e: MouseEvent) => {
      if (!(e.target as Element).closest?.('a[href="#designs"]')) return;
      e.preventDefault();
      history.replaceState(null, '', '#designs');
      open();
    };
    open();
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);
  const closeZoom = useCallback(() => setZoom(false), []);

  // The poster follows the site language until the user picks one in the Words tab.
  const posterLangPicked = useRef(false);
  useEffect(() => {
    if (!posterLangPicked.current) setConfig((c) => withPosterLang(c, lang));
  }, [lang]);
  const svgRef = useRef<SVGSVGElement>(null);

  const set = <K extends keyof PosterConfig>(key: K, value: PosterConfig[K]) => setConfig((c) => ({ ...c, [key]: value }));
  const setLayer = (key: keyof Layers, value: boolean) => setConfig((c) => ({ ...c, layers: { ...c.layers, [key]: value } }));

  const { utc, tzError } = useMemo(() => {
    try {
      if (!isValidTimeZone(config.timeZone)) throw new Error('tz');
      return { utc: zonedTimeToUtc(config.date, config.time, config.timeZone), tzError: false };
    } catch {
      return { utc: null, tzError: true };
    }
  }, [config.date, config.time, config.timeZone]);

  const sky = useMemo(
    () => {
      if (!utc) return null;
      const [h, m] = config.time.split(':').map(Number);
      return computeSky({ utc, latitude: config.latitude, longitude: config.longitude, localHour: h + m / 60 });
    },
    [utc, config.latitude, config.longitude, config.time],
  );
  // Is the date's star sign above the horizon? (A sun sign sits near the Sun, so at night it is often set.)
  const signVisible = !!sky && sky.constellations.some((c) => c.id === sky.zodiac.id && c.lines.some((l) => l.some((p) => p.alt > 0)));
  const starCount = sky ? sky.stars.filter((s) => s.mag <= config.magLimit).length : 0;

  const setCoords = (lat: number, lon: number, knownZone?: string) => {
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return;
    let tz = knownZone && isValidTimeZone(knownZone) ? knownZone : config.timeZone;
    if (!knownZone) {
      try {
        tz = tzlookup(lat, lon);
      } catch {
        /* keep the current zone */
      }
    }
    setConfig((c) => ({ ...c, latitude: lat, longitude: lon, timeZone: tz }));
  };

  const doExport = async (format: ExportFormat) => {
    if (!svgRef.current || !sizeOk) return;
    setBusy(format);
    setMessage('');
    try {
      const page = pageSizeMm(config);
      const profile = PROFILES[config.profile];
      const dpi = format === 'svg' ? 0 : config.profile === 'screen' ? Math.max(150, (2400 / page.w) * 25.4) : profile.dpi;
      const used = await exportPoster({
        svg: svgRef.current,
        font: config.font,
        lang: config.posterLang,
        extraFonts: config.showSignature ? [sealFontSpec(config.posterLang)] : [],
        format,
        widthMm: page.w,
        heightMm: page.h,
        dpi,
        paper: svgRef.current.querySelector('rect')?.getAttribute('fill') ?? '#000',
        filename: `star-map-${config.date}-${sizeSlug(config)}-${config.profile}`,
        title: config.title || 'Star map',
      });
      if (format !== 'svg' && used < dpi - 1) setMessage(`${used} dpi`);
    } catch (e) {
      setMessage(`${t('error')}: ${(e as Error).message}`);
    } finally {
      setBusy(null);
    }
  };

  const offset = utc ? formatUtcOffset(timeZoneOffsetMinutes(utc, config.timeZone)) : '';
  const tabs: [Tab, string][] = [
    ['moment', t('tabMoment')],
    ['words', t('tabWords')],
    ['design', t('tabDesign')],
    ['print', t('tabPrint')],
  ];

  return (
    <section className="studio" id="create">
      <div className="stage">
        <div className={sizeOk ? 'stage-inner' : 'stage-inner stale'}>
          {sky ? (
            <button
              type="button"
              className={mat === 'none' ? 'poster-button no-mat' : 'poster-button'}
              style={mat === 'none' ? undefined : ({ '--mat': MATS[mat] } as CSSProperties)}
              onClick={() => setZoom(true)}
              aria-label={`${t('zoom')} · ${t('ruler', { size: printSize(config).label })}`}
            >
              <span className="poster-box">
                <Poster ref={svgRef} config={config} sky={sky} className="poster" uid="live" sealPaths={sealPathsNow} art={art} />
                <Rulers page={pageSizeMm(config)} unit={printSize(config).unit ?? 'cm'} />
              </span>
              <span className="zoom-hint" aria-hidden="true">
                <svg viewBox="0 0 20 20"><circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.3" /><path d="M12.5 12.5L17 17M6 8.5h5M8.5 6v5" stroke="currentColor" strokeWidth="1.3" /></svg>
                {t('zoom')}
              </span>
            </button>
          ) : (
            <div className="poster-empty">{t('error')}</div>
          )}
        </div>
        {zoom && sky && (
          <Lightbox
            ratio={pageSizeMm(config).h / pageSizeMm(config).w}
            label={t('zoom')}
            closeLabel={t('close')}
            hint={t('zoomHint')}
            onClose={closeZoom}
          >
            <Poster config={config} sky={sky} className="poster-zoom" uid="zoom" sealPaths={sealPathsNow} art={art} />
          </Lightbox>
        )}
        <div className="mat-switch" role="radiogroup" aria-label={t('mat')}>
          <span className="mat-label">{t('mat')}</span>
          {(Object.keys(MATS) as MatId[]).map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={mat === m}
              title={t(`mats.${m}`)}
              aria-label={t(`mats.${m}`)}
              className={mat === m ? `mat-swatch mat-${m} on` : `mat-swatch mat-${m}`}
              style={m === 'none' ? undefined : { background: MATS[m] }}
              onClick={() => setMat(m)}
            />
          ))}
        </div>
        <div className="profile-switch" role="radiogroup" aria-label={t('output')}>
          {(Object.keys(PROFILES) as ProfileId[]).map((p) => (
            <button key={p} type="button" role="radio" aria-checked={config.profile === p} className={config.profile === p ? 'on' : ''} disabled={!!busy} onClick={() => set('profile', p)}>
              {t(`profiles.${p}`)}
            </button>
          ))}
        </div>
      </div>

      <div className="panel">
        <nav className="tabs" role="tablist">
          {tabs.map(([id, label], i) => (
            <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>
              <span className="tab-num">0{i + 1}</span>
              {label}
            </button>
          ))}
        </nav>

        {tab === 'moment' && (
          <div className="tab-body">
            <div className="row">
              <Field label={t('date')}>
                <input type="date" value={config.date} onChange={(e) => e.target.value && set('date', e.target.value)} />
              </Field>
              <Field label={t('time')}>
                <input type="time" value={config.time} onChange={(e) => e.target.value && set('time', e.target.value)} />
              </Field>
            </div>
            <Field label={t('place')} group>
              <PlaceSearch
                value={config.placeLabel}
                lang={config.posterLang}
                t={t}
                onPick={(p) => {
                  setCoords(p.latitude, p.longitude, p.timeZone);
                  set('placeLabel', p.label);
                }}
              />
            </Field>
            <details className="advanced">
              <summary>
                {t('adjustCoords')}
                <span>{config.timeZone} · {offset}</span>
              </summary>
              <div className="row">
                <Field label={t('latitude')}>
                  <CoordInput value={config.latitude} min={-90} max={90} onCommit={(v) => setCoords(v, config.longitude)} />
                </Field>
                <Field label={t('longitude')}>
                  <CoordInput value={config.longitude} min={-180} max={180} onCommit={(v) => setCoords(config.latitude, v)} />
                </Field>
              </div>
              <Field label={t('timeZone')}>
                <input list="tz-list" value={config.timeZone} className={tzError ? 'invalid' : ''} onChange={(e) => set('timeZone', e.target.value)} />
                <datalist id="tz-list">
                  {TIME_ZONES.map((z) => (
                    <option key={z} value={z} />
                  ))}
                </datalist>
              </Field>
            </details>
            {utc && <p className="note subtle">{t('utcIs')} {utc.toISOString().slice(0, 16).replace('T', ' ')} UTC · {formatCoordinates(config.latitude, config.longitude, lang)}</p>}
            {sky && <SkyFacts sky={sky} t={t} lang={lang} stars={starCount} />}
          </div>
        )}

        {tab === 'words' && (
          <div className="tab-body">
            <Field label={t('title')}>
              <input value={config.title} maxLength={60} onChange={(e) => setConfig((c) => ({ ...c, title: e.target.value, wordsEdited: true }))} />
            </Field>
            <Field label={t('subtitle')}>
              <input value={config.subtitle} maxLength={80} onChange={(e) => setConfig((c) => ({ ...c, subtitle: e.target.value, wordsEdited: true }))} />
            </Field>
            <Field label={t('locationLine')} hint={t('placeLineHint')}>
              <input value={config.locationLine} placeholder={config.placeLabel} maxLength={70} onChange={(e) => set('locationLine', e.target.value)} />
            </Field>
            <Field label={t('dateLine')} hint={t('auto')}>
              <input value={config.dateLine} placeholder={formatMoment(config.date, config.time, config.posterLang)} maxLength={70} onChange={(e) => set('dateLine', e.target.value)} />
            </Field>
            <label className="check">
              <input type="checkbox" checked={config.showCoordinates} onChange={(e) => set('showCoordinates', e.target.checked)} />
              <span>{t('showCoords')}</span>
            </label>
            <div className="signature-box">
              <label className="check">
                <input type="checkbox" checked={config.showSignature} onChange={(e) => set('showSignature', e.target.checked)} />
                <span>{t('signatureToggle')}</span>
              </label>
              {config.showSignature && (
                <>
                  <Field label={t('signature')} hint={t('signatureHint')}>
                    <input value={config.signature} maxLength={24} placeholder={t('signaturePlaceholder')} autoFocus onChange={(e) => set('signature', e.target.value)} />
                  </Field>
                  <label className="check">
                    <input type="checkbox" checked={config.showSeal} onChange={(e) => set('showSeal', e.target.checked)} />
                    <span>{t('sealToggle')}</span>
                  </label>
                  {config.showSeal && /[\u2e80-\u9fff\uac00-\ud7af]/.test(config.signature) && (
                    <Field label={t('sealScript')} hint={config.sealScript === 'zhuan' ? `${seal.state === 'loading' ? t('sealLoading') + ' · ' : seal.state === 'missing' ? t('sealMissing') + ' · ' : seal.state === 'error' ? t('sealError') + ' · ' : ''}${SEAL_FONT_CREDIT}` : undefined} group>
                      <div className="segmented">
                        {(['zhuan', 'kai'] as SealScript[]).map((v) => (
                          <button key={v} type="button" className={config.sealScript === v ? 'on' : ''} onClick={() => set('sealScript', v)}>
                            {t(`sealScripts.${v}`)}
                          </button>
                        ))}
                      </div>
                    </Field>
                  )}
                  {config.showSeal && (
                    <Field label={t('sealColor')} group>
                      <div className="segmented">
                        {(['theme', 'cinnabar'] as SealColor[]).map((v) => (
                          <button key={v} type="button" className={config.sealColor === v ? 'on' : ''} onClick={() => set('sealColor', v)}>
                            {t(`sealColors.${v}`)}
                          </button>
                        ))}
                      </div>
                    </Field>
                  )}
                </>
              )}
            </div>
            <Field label={t('posterLang')}>
              <select
                value={config.posterLang}
                onChange={(e) => {
                  const l = e.target.value as Lang;
                  posterLangPicked.current = true;
                  ensureLangFont(l);
                  setConfig((c) => withPosterLang(c, l));
                }}
              >
                {LANGS.map((l) => (
                  <option key={l.id} value={l.id} lang={l.html}>
                    {l.name}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        )}

        {tab === 'design' && (
          <div className="tab-body">
            <section className="designs" id="designs" aria-labelledby="designs-title">
              <div className="section-head">
                <h3 id="designs-title">{t('designs')}</h3>
                <span>{t('designsHint')}</span>
              </div>
              {sky && (
                <div className="design-grid">
                  {DESIGNS.map((d) => (
                    <DesignThumb
                      key={d.id}
                      id={d.id}
                      config={thumbBase}
                      sky={sky}
                      parts={d.parts}
                      label={t(`designNames.${d.id}`)}
                      on={current === d.id}
                      onPick={pickDesign}
                    />
                  ))}
                </div>
              )}
            </section>

            <section className="custom" aria-labelledby="custom-title">
              <div className="section-head">
                <h3 id="custom-title">{t('customize')}</h3>
                <span className={current ? 'badge' : 'badge on'}>{current ? t(`designNames.${current}`) : t('customBadge')}</span>
              </div>
              <p className="note subtle">{t('customizeHint')}</p>
            </section>

            <Field label={t('ring')} group>
              <div className="option-grid five">
                {(['clock', 'orbit', 'plain', 'compass', 'heritage'] as RingId[]).map((r) => (
                  <button key={r} type="button" className={config.ring === r ? 'option on' : 'option'} aria-pressed={config.ring === r} onClick={() => set('ring', r)}>
                    <RingIcon id={r} />
                    <span>{t(`rings.${r}`)}</span>
                  </button>
                ))}
              </div>
            </Field>
            <Field label={t('frame')} group>
              <div className="option-grid five">
                {(['deco', 'none', 'hairline', 'bold', 'double'] as FrameId[]).map((f) => (
                  <button key={f} type="button" className={config.frame === f ? 'option on' : 'option'} aria-pressed={config.frame === f} onClick={() => set('frame', f)}>
                    <FrameIcon id={f} />
                    <span>{t(`frames.${f}`)}</span>
                  </button>
                ))}
              </div>
            </Field>
            <Field label={t('textLayout')} group>
              <div className="segmented">
                {(['centered', 'editorial'] as TextLayout[]).map((v) => (
                  <button key={v} type="button" className={config.textLayout === v ? 'on' : ''} onClick={() => set('textLayout', v)}>
                    {t(`textLayouts.${v}`)}
                  </button>
                ))}
              </div>
            </Field>
            <Field label={t('legend')} hint={t('legendHint')} group>
              <div className="segmented">
                {[true, false].map((v) => (
                  <button key={String(v)} type="button" className={config.legend === v ? 'on' : ''} onClick={() => set('legend', v)}>
                    {v ? t('on') : t('off')}
                  </button>
                ))}
              </div>
            </Field>
            <Field label={t('palette')} group>
              <div className="swatches">
                {THEMES.map((th) => (
                  <button key={th.id} type="button" className={config.theme === th.id ? 'swatch on' : 'swatch'} onClick={() => set('theme', th.id)} title={t(`themes.${th.id}`)}>
                    <span className="chip" style={{ background: th.base.paper, borderColor: th.base.accent }}>
                      <span style={{ background: th.base.accent }} />
                    </span>
                    <em>{t(`themes.${th.id}`)}</em>
                  </button>
                ))}
              </div>
            </Field>
            <Field label={t('typeface')} group>
              <div className="segmented">
                {(['serif', 'sans'] as const).map((f) => (
                  <button key={f} type="button" className={config.font === f ? `on font-${f}` : `font-${f}`} onClick={() => set('font', f)}>
                    {t(`fonts.${f}`)}
                  </button>
                ))}
              </div>
            </Field>
            <Field label={`${t('depth')} · ${config.magLimit.toFixed(1)}`} hint={t('depthHint')}>
              <input type="range" min={3.5} max={6} step={0.1} value={config.magLimit} onChange={(e) => set('magLimit', parseFloat(e.target.value))} />
            </Field>
            <fieldset className="layers">
              <legend>{t('layers')}</legend>
              {(Object.keys(config.layers) as (keyof Layers)[]).map((k) => (
                <label key={k} className="check">
                  <input type="checkbox" checked={config.layers[k]} onChange={(e) => setLayer(k, e.target.checked)} />
                  <span>{t(`layerNames.${k}`)}</span>
                </label>
              ))}
            </fieldset>
            {config.layers.starSign && sky && !signVisible && (
              <p className="sign-note" role="status">
                {t('signBelow', { sign: posterWords(config.posterLang).zodiac[sky.zodiac.id] })}
              </p>
            )}
          </div>
        )}

        {tab === 'print' && (
          <div className="tab-body">
            <Field label={t('size')}>
              <select value={config.sizeId} disabled={!!busy} onChange={(e) => set('sizeId', e.target.value)}>
                {SIZES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
                <option value="custom">{t('sizeCustom')}</option>
              </select>
            </Field>
            {config.sizeId === 'custom' && (
              <CustomSize t={t} value={config.customSize} disabled={!!busy} onCommit={(v) => set('customSize', v)} onValidity={setSizeOk} />
            )}
            <Field label={t('output')} hint={t('previewing')} group>
              <div className="profiles">
                {(Object.keys(PROFILES) as ProfileId[]).map((p) => (
                  <button key={p} type="button" className={config.profile === p ? 'profile on' : 'profile'} disabled={!!busy} onClick={() => set('profile', p)}>
                    <strong>{t(`profiles.${p}`)}</strong>
                    <span>{t(`profileNotes.${p}`)}</span>
                  </button>
                ))}
              </div>
            </Field>
            <div className="downloads">
              {FORMATS[config.profile].map((f, i) => (
                <button key={f} type="button" className={i === 0 ? 'btn primary' : 'btn'} disabled={!!busy || !sky || !sizeOk} onClick={() => doExport(f)}>
                  {busy === f ? t('working') : `${t('download')} ${t(`formats.${f}`)}`}
                </button>
              ))}
            </div>
            {!sizeOk && <p className="note error">{t('customBlocked')}</p>}
            {message && <p className="note">{message}</p>}
            <p className="note subtle">{t('exportNote')}</p>
            <p className="note subtle">
              {themeById(config.theme).dark && config.profile === 'home' ? t('profileNotes.home') : ''}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}

