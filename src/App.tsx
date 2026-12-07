import { useEffect, useState } from 'react';
import { UI, type Lang, type UIText } from './i18n';
import { Studio } from './components/Studio';

const initialLang = (): Lang => {
  const saved = localStorage.getItem('smp-lang');
  return saved === 'zh' || saved === 'en' ? saved : 'en';
};

export function App() {
  const [lang, setLang] = useState<Lang>(initialLang);
  const t: UIText = UI[lang];

  useEffect(() => {
    localStorage.setItem('smp-lang', lang);
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  }, [lang]);

  return (
    <>
      <header className="topbar">
        <a className="brand" href="#top">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="10.5" fill="none" stroke="currentColor" strokeWidth="0.8" />
            <path d="M12 5.5L13.4 10.6L18.5 12L13.4 13.4L12 18.5L10.6 13.4L5.5 12L10.6 10.6Z" fill="currentColor" />
          </svg>
          {t.brand}
        </a>
        <nav>
          <a href="#create">{t.navCreate}</a>
          <a href="#how">{t.navHow}</a>
          <button type="button" className="lang" onClick={() => setLang(lang === 'en' ? 'zh' : 'en')} aria-label="Switch language">
            {lang === 'en' ? '中文' : 'EN'}
          </button>
        </nav>
      </header>

      <main id="top">
        <section className="hero">
          <p className="kicker">{t.heroKicker}</p>
          <h1>{t.heroTitle}</h1>
          <p className="lead">{t.heroLead}</p>
          <div className="hero-ctas">
            <a className="btn primary" href="#create">
              {t.heroCta}
            </a>
            <a className="btn" href="#designs">
              {t.browseDesigns}
            </a>
          </div>
        </section>

        <Studio t={t} lang={lang} />

        <section className="how" id="how">
          <h2>{t.howTitle}</h2>
          <div className="how-grid">
            {t.how.map(([title, body], i) => (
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
        <p>{t.footer}</p>
        <p>
          <a href="https://github.com/01iverx/star-map-prints">GitHub</a> · MIT
        </p>
      </footer>
    </>
  );
}
