// Place search via OpenStreetMap Nominatim (free, no key).
// Usage policy: at most 1 request per second, cache results, show attribution.
// https://operations.osmfoundation.org/policies/nominatim/

export interface Place {
  label: string;
  detail: string;
  latitude: number;
  longitude: number;
}

interface NominatimResult {
  lat: string;
  lon: string;
  display_name: string;
  name?: string;
  address?: Record<string, string>;
}

const cache = new Map<string, Place[]>();
let lastRequest = 0;

function shortLabel(r: NominatimResult): string {
  const a = r.address ?? {};
  const locality = a.city || a.town || a.village || a.municipality || a.county || r.name || '';
  const region = a.state || a.province || a.region || '';
  const country = a.country || '';
  return [locality, region !== locality ? region : '', country].filter(Boolean).join(', ') || r.display_name;
}

export async function searchPlaces(query: string, lang: string, signal?: AbortSignal): Promise<Place[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const key = `${lang}|${q.toLowerCase()}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const wait = lastRequest + 1100 - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
  lastRequest = Date.now();

  const url = new URL('https://nominatim.openstreetmap.org/search');
  url.searchParams.set('q', q);
  url.searchParams.set('format', 'jsonv2');
  url.searchParams.set('addressdetails', '1');
  url.searchParams.set('limit', '6');
  url.searchParams.set('accept-language', lang === 'zh' ? 'zh-CN,zh,en' : 'en');
  const res = await fetch(url, { signal, headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`Place search failed (HTTP ${res.status})`);
  const data = (await res.json()) as NominatimResult[];
  const places = data.map((r) => ({
    label: shortLabel(r),
    detail: r.display_name,
    latitude: Number(r.lat),
    longitude: Number(r.lon),
  }));
  cache.set(key, places);
  return places;
}
