// Seçili dil. LanguageProvider her çizimde günceller; tx() buradan okur.
let language = 'tr';
export const setCurrentLanguage = (next) => { language = next; };
export const getCurrentLanguage = () => language;
