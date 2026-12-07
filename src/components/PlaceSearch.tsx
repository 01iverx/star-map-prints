import { useEffect, useRef, useState } from 'react';
import { PlaceSearchUnavailable, searchPlaces, type Place } from '../services/geocode';
import type { UIT } from '../i18n';

interface Props {
  value: string;
  lang: string;
  t: UIT;
  onPick: (place: Place) => void;
}

export function PlaceSearch({ value, lang, t, onPick }: Props) {
  const [query, setQuery] = useState(value);
  const [results, setResults] = useState<Place[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const typed = useRef(false);

  useEffect(() => {
    if (!typed.current) setQuery(value);
  }, [value]);

  useEffect(() => {
    if (!typed.current) return;
    if (query.trim().length < 2) {
      setResults(null);
      setOpen(false);
      return;
    }
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      setBusy(true);
      setError('');
      try {
        setResults(await searchPlaces(query, lang, ctrl.signal));
        setOpen(true);
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
        setError(e instanceof PlaceSearchUnavailable ? t('searchUnavailable') : `${t('error')}: ${(e as Error).message}`);
      } finally {
        setBusy(false);
      }
    }, 650);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [query, lang, t]);

  return (
    <div className="place">
      <input
        type="search"
        value={query}
        placeholder={t('placeHint')}
        autoComplete="off"
        aria-label={t('place')}
        onChange={(e) => {
          typed.current = true;
          setQuery(e.target.value);
        }}
        onFocus={() => results && setOpen(true)}
        onBlur={(e) => {
          // Keep the list open while focus moves into it (keyboard users tab to a result).
          const box = e.currentTarget.parentElement;
          setTimeout(() => {
            if (!box?.contains(document.activeElement)) setOpen(false);
          }, 150);
        }}
      />
      {busy && <span className="place-status">{t('searching')}</span>}
      {error && <p className="field-error">{error}</p>}
      {open && results && (
        <ul className="place-results" aria-label={t('place')}>
          {results.length === 0 && <li className="muted">{t('noResults')}</li>}
          {results.map((p) => (
            <li key={`${p.latitude},${p.longitude},${p.detail}`}>
              <button
                type="button"
                onBlur={(e) => {
                  const box = e.currentTarget.closest('.place');
                  setTimeout(() => {
                    if (!box?.contains(document.activeElement)) setOpen(false);
                  }, 150);
                }}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  typed.current = false;
                  setOpen(false);
                  onPick(p);
                }}
              >
                <strong>{p.label}</strong>
                <span>{p.detail}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="attribution">GeoNames via Open-Meteo · © OpenStreetMap contributors</p>
    </div>
  );
}
