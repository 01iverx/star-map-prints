import type { PosterLang } from './config';

const MONTHS_EN = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const ordinal = (n: number) => {
  const s = n % 100 >= 11 && n % 100 <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
  return `${n}${s}`;
};

/** "24th October 2026 · 6:06 PM" / "2026年10月24日 18:06" from local wall-clock fields. */
export function formatMoment(date: string, time: string, lang: PosterLang): string {
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  if (!y || !m || !d || Number.isNaN(hh) || Number.isNaN(mm)) return '';
  const min = String(mm).padStart(2, '0');
  if (lang === 'zh') return `${y}年${m}月${d}日 ${String(hh).padStart(2, '0')}:${min}`;
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${ordinal(d)} ${MONTHS_EN[m - 1]} ${y} · ${h12}:${min} ${hh < 12 ? 'AM' : 'PM'}`;
}

export function formatCoordinates(lat: number, lon: number, lang: PosterLang): string {
  // Choose the hemisphere from the printed (rounded) value, so -0.00001 is not "0.0000° S".
  lat = Number(lat.toFixed(4));
  lon = Number(lon.toFixed(4));
  const la = `${Math.abs(lat).toFixed(4)}°`;
  const lo = `${Math.abs(lon).toFixed(4)}°`;
  if (lang === 'zh') return `${lat >= 0 ? '北纬' : '南纬'} ${la} · ${lon >= 0 ? '东经' : '西经'} ${lo}`;
  return `${la} ${lat >= 0 ? 'N' : 'S'} · ${lo} ${lon >= 0 ? 'E' : 'W'}`;
}
