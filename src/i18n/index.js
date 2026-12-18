/**
 * Metin çevirisi. Anahtar, metnin Türkçe halidir; Türkçe seçiliyken aynen döner.
 *
 *   const tx = useTx();                 // bileşen, dil değişince yeniden çizilsin
 *   tx('Kaydet')                        // "Save", "Speichern"...
 *   tx('{n} gün kaldı', { n: 3 })
 */
import { useLanguage } from '../Context/LanguageContext';
import { getCurrentLanguage } from './current';
import phrases from './phrases';

const COLUMN = { en: 0, de: 1, fr: 2, ru: 3 };

export function tx(text, params) {
  if (typeof text !== 'string') return text;
  const entry = phrases[text] ?? phrases[text.trim()];
  let out = entry?.[COLUMN[getCurrentLanguage()]] ?? text;
  if (params) out = out.replace(/\{(\w+)\}/g, (match, key) => (key in params ? String(params[key]) : match));
  return out;
}

const LOCALES = { tr: 'tr-TR', en: 'en-GB', de: 'de-DE', fr: 'fr-FR', ru: 'ru-RU' };

/** Tarihleri seçili dilde yazmak için. */
export const dateLocale = () => LOCALES[getCurrentLanguage()] ?? 'tr-TR';

export function useTx() {
  useLanguage(); // dil değişince bileşen yeniden çizilsin
  return tx;
}
