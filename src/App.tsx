import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import i18n, { LANGS, ensureLangFont, isLang, langInfo, type Lang } from './i18n';
import { Studio } from './components/Studio';

/** Data, software and art the site is built on, one line each in the footer. */
const CREDITS: { key: 'stars' | 'ephemeris' | 'places' | 'seal' | 'art'; parts: { name: string; url: string }[]; license?: { name: string; url: string } }[] = [
  {
    key: 'stars',
    parts: [
      { name: 'HYG Database', url: 'https://github.com/astronexus/HYG-Database' },
      { name: 'd3-celestial', url: 'https://github.com/ofrohn/d3-celestial' },
    ],
    license: { name: 'BSD-3-Clause', url: 'https://github.com/ofrohn/d3-celestial/blob/master/LICENSE' },
  },
  {
    key: 'ephemeris',
    parts: [{ name: 'Astronomy Engine', url: 'https://github.com/cosinekitty/astronomy' }],
    license: { name: 'MIT', url: 'https://github.com/cosinekitty/astronomy/blob/master/LICENSE' },
  },
  {
    key: 'places',
    parts: [
      { name: 'GeoNames / Open-Meteo', url: 'https://open-meteo.com/en/docs/geocoding-api' },
      { name: '© OpenStreetMap contributors', url: 'https://www.openstreetmap.org/copyright' },
    ],
  },
  {
    key: 'seal',
    parts: [{ name: '崇羲篆體 © 中央研究院', url: 'https://xiaoxue.iis.sinica.edu.tw/chongxi/' }],
    license: { name: 'CC BY-ND 3.0 TW', url: 'https://creativecommons.org/licenses/by-nd/3.0/tw/' },
  },
  {
    key: 'art',
    parts: [{ name: 'Johan Meuris / Stellarium', url: 'https://github.com/Stellarium/stellarium/tree/master/skycultures/modern' }],
    license: { name: 'Free Art License', url: 'https://artlibre.org/licence/lal/en/' },
  },
];

const initialLang = (): Lang => {
  const saved = localStorage.getItem('smp-lang');
  return isLang(saved) ? saved : 'en';
};

export function App() {
  const [lang, setLang] = useState<Lang>(initialLang);
  const { t } = useTranslation('translation', { keyPrefix: 'ui' });

  useEffect(() => {
    localStorage.setItem('smp-lang', lang);
    document.documentElement.lang = langInfo(lang).html;
    ensureLangFont(lang);
    void i18n.changeLanguage(lang);
  }, [lang]);

  return (
    <>
      <header className="topbar">
        <a className="brand" href="#top">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="10.5" fill="none" stroke="currentColor" strokeWidth="0.8" />
            <path d="M12 5.5L13.4 10.6L18.5 12L13.4 13.4L12 18.5L10.6 13.4L5.5 12L10.6 10.6Z" fill="currentColor" />
          </svg>
          {t('brand')}
        </a>
        <nav>
          <a href="#create">{t('navCreate')}</a>
          <a href="#how">{t('navHow')}</a>
          <label className="lang">
            <span className="sr-only">{t('language')}</span>
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" />
              <path d="M1.5 8h13M8 1.5c2 2 2.6 4 2.6 6.5S10 12.5 8 14.5M8 1.5C6 3.5 5.4 5.5 5.4 8S6 12.5 8 14.5" fill="none" stroke="currentColor" />
            </svg>
            <select value={lang} onChange={(e) => isLang(e.target.value) && setLang(e.target.value)}>
              {LANGS.map((l) => (
                <option key={l.id} value={l.id} lang={l.html}>
                  {l.name}
                </option>
              ))}
            </select>
          </label>
        </nav>
      </header>

      {/* No id="top" here: with no such element, "#top" scrolls to the very top (HTML spec),
          instead of to <main>, which sits below the sticky header. */}
      <main>
        <section className="hero">
          <p className="kicker">{t('heroKicker')}</p>
          <h1>{t('heroTitle')}</h1>
          <p className="lead">{t('heroLead')}</p>
          <div className="hero-ctas">
            <a className="btn primary" href="#create">
              {t('heroCta')}
            </a>
            <a className="btn" href="#designs">
              {t('browseDesigns')}
            </a>
          </div>
        </section>

        <Studio t={t} lang={lang} />

        <section className="how" id="how">
          <h2>{t('howTitle')}</h2>
          <div className="how-grid">
            {(t('how', { returnObjects: true }) as string[][]).map(([title, body], i) => (
              <article key={title}>
                <span className="how-num">0{i + 1}</span>
                <h3>{title}</h3>
                <p>{body}</p>
              </article>
            ))}
          </div>
        </section>
      </main>

      <footer className="footer">
        <a className="author" href="https://github.com/01iverx" target="_blank" rel="noopener noreferrer">
          <span>{t('madeBy')}</span>
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path
              fill="currentColor"
              d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"
            />
          </svg>
          <strong>01iverx</strong>
        </a>
        <ul className="credits">
          {CREDITS.map((c) => (
            <li key={c.key}>
              <span>{t(`credits.${c.key}`)}</span>
              {c.parts.map((p, i) => (
                <span key={p.url}>
                  {i > 0 && ' · '}
                  <a href={p.url} target="_blank" rel="noopener noreferrer">
                    {p.name}
                  </a>
                </span>
              ))}
              {c.license && (
                <>
                  {' · '}
                  <a href={c.license.url} target="_blank" rel="noopener noreferrer" className="license">
                    {c.license.name}
                  </a>
                </>
              )}
            </li>
          ))}
        </ul>
        <p>
          <a href="https://github.com/01iverx/star-map-prints" target="_blank" rel="noopener noreferrer">
            {t('sourceCode')}
          </a>{' '}
          · MIT © {new Date().getFullYear()} 01iverx
        </p>
      </footer>
    </>
  );
}
