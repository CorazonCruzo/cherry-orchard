// Глобальная 9-языковая локализация «Вишнёвого сада» (единый стандарт с проектом chestnykh):
// en, ru, es, de, fr, pt, ja, zh, el. Автоопределение по ?lang= → localStorage → navigator.languages → en.
import { en } from './i18n/en.js';
import { ru } from './i18n/ru.js';
import { es } from './i18n/es.js';
import { de } from './i18n/de.js';
import { fr } from './i18n/fr.js';
import { pt } from './i18n/pt.js';
import { ja } from './i18n/ja.js';
import { zh } from './i18n/zh.js';
import { el } from './i18n/el.js';

const STORAGE_KEY = 'cherry-orchard-lang';

export const LANGUAGES = {
  en: 'English',
  ru: 'Русский',
  es: 'Español',
  de: 'Deutsch',
  fr: 'Français',
  pt: 'Português',
  ja: '日本語',
  zh: '中文',
  el: 'Ελληνικά',
};

export const LOCALES = Object.keys(LANGUAGES);

const COPIES = { en, ru, es, de, fr, pt, ja, zh, el };

function matchLocale(raw) {
  if (!raw) return null;
  const code = String(raw).toLowerCase().split(/[-_]/)[0];
  return Object.hasOwn(COPIES, code) ? code : null;
}

function detectLang() {
  // 1. ?lang= имеет наивысший приоритет (удобно для прямых ссылок из портфолио и шеринга)
  const forced = matchLocale(new URLSearchParams(location.search).get('lang'));
  if (forced) return forced;
  // 2. Явный выбор пользователя из предыдущей сессии
  try {
    const saved = matchLocale(localStorage.getItem(STORAGE_KEY));
    if (saved) return saved;
  } catch {}
  // 3. Предпочтительные языки браузера по порядку (pt-BR → pt, zh-TW → zh, ru-RU → ru)
  const preferred = navigator.languages?.length ? navigator.languages : [navigator.language || 'en'];
  for (const tag of preferred) {
    const m = matchLocale(tag);
    if (m) return m;
  }
  return 'en';
}

let current = detectLang();
const listeners = new Set();

function syncDocument(lang) {
  const copy = COPIES[lang];
  document.documentElement.lang = lang;
  document.title = copy.siteTitle;
  const cv = document.getElementById('scene');
  if (cv) cv.setAttribute('aria-label', copy.canvasAria);
}

export const i18n = {
  languages: LANGUAGES,
  locales: LOCALES,
  get lang() { return current; },
  get t() { return COPIES[current]; },
  setLang(lang) {
    const code = matchLocale(lang);
    if (!code || code === current) return;
    current = code;
    try { localStorage.setItem(STORAGE_KEY, code); } catch {}
    syncDocument(code);
    listeners.forEach(fn => fn(code, COPIES[code]));
  },
  toggle() {
    const idx = LOCALES.indexOf(current);
    this.setLang(LOCALES[(idx + 1) % LOCALES.length]);
  },
  onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  stepText(ruText) { return COPIES[current].veil.steps[ruText] ?? ruText; },
};

syncDocument(current);
