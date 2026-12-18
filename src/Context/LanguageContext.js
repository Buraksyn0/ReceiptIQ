/**
 * LanguageContext — Uygulama Dil Yönetimi
 *
 * Dil sırasıyla şuradan gelir:
 *   1. Giriş yapılmışsa hesabın dil tercihi
 *   2. Bu telefonda daha önce seçilen dil
 *   3. Telefonun dili (desteklenmiyorsa İngilizce)
 *
 * Kullanım:
 *   const { t, language, setLanguage } = useLanguage();
 */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import { AuthContext } from './AuthContext';
import translations from '../Constants/Translations';
import { setCurrentLanguage } from '../i18n/current';

const STORAGE_KEY = 'app_language';

export const LANGUAGES = [
  { code: 'tr', name: 'Türkçe' },
  { code: 'en', name: 'English' },
  { code: 'de', name: 'Deutsch' },
  { code: 'fr', name: 'Français' },
  { code: 'ru', name: 'Русский' },
];

export function deviceLanguage() {
  const code = getLocales()?.[0]?.languageCode;
  return LANGUAGES.some((l) => l.code === code) ? code : 'en';
}

export const LanguageContext = createContext({ t: translations.tr, language: 'tr', setLanguage: () => {} });

export function LanguageProvider({ children }) {
  const { user } = useContext(AuthContext);
  const preference = user?.language_preference;
  const [savedLanguage, setSavedLanguage] = useState(null);

  // Çıkış yapılınca kullanıcı bilgisi gider; giriş ekranları son seçilen dilde kalsın
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((value) => value && setSavedLanguage((current) => current ?? value))
      .catch(() => {});
  }, []);

  const setLanguage = useCallback((code) => {
    setSavedLanguage(code);
    AsyncStorage.setItem(STORAGE_KEY, code).catch(() => {});
  }, []);

  useEffect(() => {
    if (preference) setLanguage(preference);
  }, [preference, setLanguage]);

  const language = preference || savedLanguage || deviceLanguage();
  const t = translations[language] || translations.tr;
  setCurrentLanguage(language);

  const value = useMemo(() => ({ t, language, setLanguage }), [t, language, setLanguage]);

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
