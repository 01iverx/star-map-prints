import type { PosterLang } from './config';
import { langInfo, posterWords } from '../i18n';

const MONTHS_EN = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const ordinal = (n: number) => {
  const s = n % 100 >= 11 && n % 100 <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
  return `${n}${s}`;
};

/** Poster date line from local wall-clock fields, e.g. "24th October 2026 · 6:06 PM",
 *  "2026年10月24日 18:06", "24 octobre 2026 à 18:06". */
export function formatMoment(date: string, time: string, lang: PosterLang): string {
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  if (!y || !m || !d || Number.isNaN(hh) || Number.isNaN(mm)) return '';
  const min = String(mm).padStart(2, '0');
  if (lang === 'en') {
    const h12 = hh % 12 === 0 ? 12 : hh % 12;
    return `${ordinal(d)} ${MONTHS_EN[m - 1]} ${y} · ${h12}:${min} ${hh < 12 ? 'AM' : 'PM'}`;
  }
  // Format the wall-clock fields as-is: build them in UTC and print in UTC.
  const at = new Date(Date.UTC(2000, m - 1, d, hh, mm));
  at.setUTCFullYear(y, m - 1, d);
  return new Intl.DateTimeFormat(langInfo(lang).locale, {
    year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'UTC',
  }).format(at);
}

export function formatCoordinates(lat: number, lon: number, lang: PosterLang): string {
  // Choose the hemisphere from the printed (rounded) value, so -0.00001 is not "0.0000° S".
  lat = Number(lat.toFixed(4));
  lon = Number(lon.toFixed(4));
  const la = `${Math.abs(lat).toFixed(4)}°`;
  const lo = `${Math.abs(lon).toFixed(4)}°`;
  const h = posterWords(lang).hemi;
  const ns = lat >= 0 ? h.n : h.s;
  const ew = lon >= 0 ? h.e : h.w;
  return h.prefix ? `${ns} ${la} · ${ew} ${lo}` : `${la} ${ns} · ${lo} ${ew}`;
}
