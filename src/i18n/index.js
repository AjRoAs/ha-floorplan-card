import { en } from './en.js';
import { es } from './es.js';

const dictionaries = { en, es };
let currentLang = 'es';

/**
 * Set active language. Accepts 'en', 'es', or locale strings like 'es-AR'.
 * Falls back to 'es' for unsupported languages.
 */
export function setLanguage(lang) {
  const code = (lang || '').split('-')[0].toLowerCase();
  currentLang = dictionaries[code] ? code : 'es';
}

/** Get current language code. */
export function getLang() {
  return currentLang;
}

/**
 * Translate a key. Supports {param} interpolation.
 * Falls back to English, then returns the key itself.
 * @param {string} key - Dot-notation key (e.g. 'card.tab.devices')
 * @param {Object} [params] - Interpolation values (e.g. { index: 1 })
 * @returns {string}
 */
export function t(key, params) {
  let str = dictionaries[currentLang]?.[key]
         ?? dictionaries.en?.[key]
         ?? key;
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      str = str.replace(`{${k}}`, v);
    }
  }
  return str;
}

/**
 * Auto-detect language from Home Assistant (2024+/2026 locale API) or browser.
 * @param {Object} [hass] - Home Assistant object (has .locale.language / .selectedLanguage / .language)
 */
export function detectLanguage(hass) {
  const haLang = hass?.locale?.language || hass?.selectedLanguage || hass?.language;
  if (haLang) {
    setLanguage(haLang);
    return;
  }
  if (typeof navigator !== 'undefined' && navigator.language) {
    setLanguage(navigator.language);
    return;
  }
  setLanguage('es');
}
