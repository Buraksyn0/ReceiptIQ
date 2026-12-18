import React, { createContext, useCallback, useContext, useMemo } from 'react';
import { AuthContext } from './AuthContext';
import { getCurrencySymbol } from '../Constants/Currencies';

/**
 * Seçili para birimi ve simgesi.
 *
 * Çeviri burada YAPILMAZ: sunucu her tutarı zaten kullanıcının biriminde gönderir
 * (her kayıt kendi birimi ve o günkü kuruyla saklanır). Uygulamanın ayrıca
 * çevirmesi tutarı iki kez çevirirdi.
 */
export const CurrencyContext = createContext({
  currency: 'TRY',
  currencySymbol: '₺',
  convertAmount: (amount) => amount,
});

export function CurrencyProvider({ children }) {
  const { user } = useContext(AuthContext);
  const currency = user?.currency_preference || 'TRY';
  const currencySymbol = getCurrencySymbol(currency);

  // Sunucudan gelen tutarı sayıya çevirir (bazı alanlar metin olarak gelir)
  const convertAmount = useCallback((amount) => {
    const n = parseFloat(amount);
    return isNaN(n) ? 0 : n;
  }, []);

  const value = useMemo(
    () => ({ currency, currencySymbol, convertAmount }),
    [currency, currencySymbol, convertAmount]
  );

  return (
    <CurrencyContext.Provider value={value}>
      {children}
    </CurrencyContext.Provider>
  );
}

export function useCurrency() {
  return useContext(CurrencyContext);
}
