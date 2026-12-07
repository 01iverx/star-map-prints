// Translations live in src/locales/<lang>.json (one file per language, ready for
// translation tools). UI strings go through react-i18next; structured poster data
// (wind names, hemisphere letters, ...) is read from the same bundles.

import i18n, { type TFunction } from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from '../locales/en.json';
import zh from '../locales/zh.json';
import zhHant from '../locales/zh-Hant.json';
import ja from '../locales/ja.json';
import ko from '../locales/ko.json';
import fr from '../locales/fr.json';
import es from '../locales/es.json';
import de from '../locales/de.json';

export type LangPack = typeof en;

declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation';
    resources: { translation: LangPack };
  }
}

/** Supported languages. `cjk` picks the Noto family that draws that script's glyph forms. */
export const LANGS = [
  { id: 'en', name: 'English', html: 'en', locale: 'en-GB', cjk: null, geo: 'en', osm: 'en' },
  { id: 'zh', name: '简体中文', html: 'zh-CN', locale: 'zh-CN', cjk: 'SC', geo: 'zh', osm: 'zh-CN,zh,en' },
  { id: 'zh-Hant', name: '繁體中文', html: 'zh-TW', locale: 'zh-TW', cjk: 'TC', geo: 'zh', osm: 'zh-TW,zh-Hant,zh,en' },
  { id: 'ja', name: '日本語', html: 'ja', locale: 'ja-JP', cjk: 'JP', geo: 'ja', osm: 'ja,en' },
  { id: 'ko', name: '한국어', html: 'ko', locale: 'ko-KR', cjk: 'KR', geo: 'ko', osm: 'ko,en' },
  { id: 'fr', name: 'Français', html: 'fr', locale: 'fr-FR', cjk: null, geo: 'fr', osm: 'fr,en' },
  { id: 'es', name: 'Español', html: 'es', locale: 'es-ES', cjk: null, geo: 'es', osm: 'es,en' },
  { id: 'de', name: 'Deutsch', html: 'de', locale: 'de-DE', cjk: null, geo: 'de', osm: 'de,en' },
] as const;

export type Lang = (typeof LANGS)[number]['id'];
export type LangInfo = (typeof LANGS)[number];

export const isLang = (v: unknown): v is Lang => LANGS.some((l) => l.id === v);
export const langInfo = (l: Lang): LangInfo => LANGS.find((x) => x.id === l) ?? LANGS[0];

const PACKS: Record<Lang, LangPack> = { en, zh, 'zh-Hant': zhHant, ja, ko, fr, es, de };

i18n.use(initReactI18next).init({
  resources: Object.fromEntries(Object.entries(PACKS).map(([k, v]) => [k, { translation: v }])),
  lng: 'en',
  fallbackLng: 'en',
  interpolation: { escapeValue: false }, // React already escapes
  returnNull: false,
});

export default i18n;

/** Translator for the site's UI strings (keys under `ui`). */
export type UIT = TFunction<'translation', 'ui'>;

/** Words printed on the poster, in `lang`. */
export const posterWords = (lang: Lang): LangPack['poster'] => PACKS[lang].poster;
/** Default title and message for `lang`. */
export const defaultWords = (lang: Lang): LangPack['words'] => PACKS[lang].words;
/** Upper-case in the language's own rules (no-op for CJK). */
export const upper = (s: string, lang: Lang) => s.toLocaleUpperCase(langInfo(lang).locale);

// --- fonts -----------------------------------------------------------------------

const CJK_FAMILIES = {
  SC: ['Noto Serif SC', 'Noto Sans SC'],
  TC: ['Noto Serif TC', 'Noto Sans TC'],
  JP: ['Noto Serif JP', 'Noto Sans JP'],
  KR: ['Noto Serif KR', 'Noto Sans KR'],
} as const;

export const cjkOf = (lang: Lang) => langInfo(lang).cjk ?? 'SC';
export const cjkFamilies = (lang: Lang) => CJK_FAMILIES[cjkOf(lang)];

/** Loads one Google Fonts family (`spec` like "Ma+Shan+Zheng") once. */
export function ensureFont(spec: string) {
  if (typeof document === 'undefined') return;
  const id = `font-${spec.split(':')[0]}`;
  if (document.getElementById(id)) return;
  const link = document.createElement('link');
  link.id = id;
  link.rel = 'stylesheet';
  link.href = `https://fonts.googleapis.com/css2?family=${spec}&display=swap`;
  document.head.appendChild(link);
}

/** Loads the language's CJK web fonts on first use (Simplified Chinese ships in index.html). */
export function ensureLangFont(lang: Lang) {
  const cjk = langInfo(lang).cjk;
  if (!cjk || cjk === 'SC' || typeof document === 'undefined') return;
  const id = `font-${cjk}`;
  if (document.getElementById(id)) return;
  const link = document.createElement('link');
  link.id = id;
  link.rel = 'stylesheet';
  link.href =
    'https://fonts.googleapis.com/css2?' +
    CJK_FAMILIES[cjk].map((f) => `family=${f.replace(/ /g, '+')}:wght@300;400;500;600`).join('&') +
    '&display=swap';
  document.head.appendChild(link);
}
