import { isLang, langInfo } from '../i18n';

// Place search.
// 1. Open-Meteo geocoding (GeoNames data, CC BY 4.0): fast, keyless, CORS-enabled,
//    reachable from mainland China, returns the IANA time zone.
// 2. OpenStreetMap Nominatim as a fallback for addresses and small places.
//    Policy: at most 1 request per second, cache results, show attribution.
//    https://operations.osmfoundation.org/policies/nominatim/

export interface Place {
  label: string;
  detail: string;
  latitude: number;
  longitude: number;
  timeZone?: string;
}

const TIMEOUT_MS = 8000;
const cache = new Map<string, Place[]>();
let lastNominatim = 0;

function withTimeout(signal?: AbortSignal): AbortSignal {
  const t = AbortSignal.timeout(TIMEOUT_MS);
  return signal ? AbortSignal.any([signal, t]) : t;
}

interface OpenMeteoResult {
  name: string;
  latitude: number;
  longitude: number;
  timezone?: string;
  country?: string;
  admin1?: string;
  admin2?: string;
}

async function openMeteo(q: string, lang: string, signal?: AbortSignal): Promise<Place[]> {
  const url = new URL('https://geocoding-api.open-meteo.com/v1/search');
  url.searchParams.set('name', q);
  url.searchParams.set('count', '6');
  url.searchParams.set('language', isLang(lang) ? langInfo(lang).geo : 'en');
  url.searchParams.set('format', 'json');
  const res = await fetch(url, { signal: withTimeout(signal) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = (await res.json()) as { results?: OpenMeteoResult[] };
  return (data.results ?? []).map((r) => {
    const parts = [r.name, r.admin1 && r.admin1 !== r.name ? r.admin1 : '', r.country ?? ''].filter(Boolean);
    return {
      label: parts.join(', '),
      detail: [r.name, r.admin2, r.admin1, r.country].filter(Boolean).join(' · '),
      latitude: r.latitude,
      longitude: r.longitude,
      timeZone: r.timezone,
    };
  });
}

interface NominatimResult {
  lat: string;
  lon: string;
  display_name: string;
  name?: string;
  address?: Record<string, string>;
}

function nominatimLabel(r: NominatimResult): string {
  const a = r.address ?? {};
  const locality = a.city || a.town || a.village || a.municipality || a.county || r.name || '';
  const region = a.state || a.province || a.region || '';
  const country = a.country || '';
  return [locality, region !== locality ? region : '', country].filter(Boolean).join(', ') || r.display_name;
}

async function nominatim(q: string, lang: string, signal?: AbortSignal): Promise<Place[]> {
  const wait = lastNominatim + 1100 - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
  lastNominatim = Date.now();
  const url = new URL('https://nominatim.openstreetmap.org/search');
  url.searchParams.set('q', q);
  url.searchParams.set('format', 'jsonv2');
  url.searchParams.set('addressdetails', '1');
  url.searchParams.set('limit', '6');
  url.searchParams.set('accept-language', isLang(lang) ? langInfo(lang).osm : 'en');
  const res = await fetch(url, { signal: withTimeout(signal), headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = (await res.json()) as NominatimResult[];
  return data.map((r) => ({
    label: nominatimLabel(r),
    detail: r.display_name,
    latitude: Number(r.lat),
    longitude: Number(r.lon),
  }));
}

export class PlaceSearchUnavailable extends Error {}

export async function searchPlaces(query: string, lang: string, signal?: AbortSignal): Promise<Place[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const key = `${lang}|${q.toLowerCase()}`;
  const hit = cache.get(key);
  if (hit) return hit;

  let places: Place[] = [];
  let failures = 0;
  // Open-Meteo only has Simplified Chinese names, so Traditional asks OpenStreetMap first.
  const providers = lang === 'zh-Hant' ? [nominatim, openMeteo] : [openMeteo, nominatim];
  for (const provider of providers) {
    try {
      places = await provider(q, lang, signal);
      if (places.length) break;
    } catch (e) {
      if (signal?.aborted) throw e;
      failures++;
    }
  }
  if (!places.length && failures === 2) throw new PlaceSearchUnavailable('unreachable');
  cache.set(key, places);
  return places;
}
