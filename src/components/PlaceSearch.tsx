import { useEffect, useRef, useState } from 'react';
import { searchPlaces, type Place } from '../services/geocode';
import type { UIText } from '../i18n';

interface Props {
  value: string;
  lang: string;
  t: UIText;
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
    if (!typed.current || query.trim().length < 2) return;
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      setBusy(true);
      setError('');
      try {
        setResults(await searchPlaces(query, lang, ctrl.signal));
        setOpen(true);
      } catch (e) {
        if ((e as Error).name !== 'AbortError') setError((e as Error).message);
      } finally {
        setBusy(false);
      }
    }, 650);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [query, lang]);

  return (
    <div className="place">
      <input
        type="search"
        value={query}
        placeholder={t.placeHint}
        autoComplete="off"
        aria-label={t.place}
        onChange={(e) => {
          typed.current = true;
          setQuery(e.target.value);
        }}
        onFocus={() => results && setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
      />
      {busy && <span className="place-status">{t.searching}</span>}
      {error && <p className="field-error">{error}</p>}
      {open && results && (
        <ul className="place-results" role="listbox">
          {results.length === 0 && <li className="muted">{t.noResults}</li>}
          {results.map((p) => (
            <li key={`${p.latitude},${p.longitude},${p.detail}`}>
              <button
                type="button"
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
      <p className="attribution">© OpenStreetMap contributors</p>
    </div>
  );
}
