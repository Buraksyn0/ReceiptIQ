import React from 'react';
import { renderHook } from '@testing-library/react-native';
import { CurrencyProvider, useCurrency } from './CurrencyContext';
import { AuthContext } from './AuthContext';

// AuthContext.js, expo-notifications gibi native modülleri içe aktarıyor —
// bunlar test ortamında (gerçek cihaz olmadan) çalışmıyor. CurrencyContext'in
// AuthContext'ten gerçekte ihtiyacı olan tek şey Context NESNESİ — bu yüzden
// gerçek dosyanın yerine, native modül içermeyen hafif bir sahtesini koyuyoruz.
jest.mock('./AuthContext', () => ({
  AuthContext: require('react').createContext({}),
}));

// AuthContext'i sahte bir kullanıcıyla besleyen sarmalayıcı — CurrencyProvider
// bunun İÇİNDE olmalı, çünkü kod useContext(AuthContext) çağırıyor.
function makeWrapper(currencyPreference) {
  return function Wrapper({ children }) {
    return (
      <AuthContext.Provider value={{ user: { currency_preference: currencyPreference } }}>
        <CurrencyProvider>{children}</CurrencyProvider>
      </AuthContext.Provider>
    );
  };
}

test('seçili birim ve simgesi kullanıcıdan gelmeli', async () => {
  // Bu kütüphanenin bu sürümünde renderHook bir Promise döndürüyor
  // (React 19'un eşzamanlı render desteği yüzünden) — await gerekiyor.
  const { result } = await renderHook(() => useCurrency(), {
    wrapper: makeWrapper('EUR'),
  });

  expect(result.current.currency).toBe('EUR');
  expect(result.current.currencySymbol).toBe('€');
});

test('sunucudan gelen tutar ikinci kez çevrilmemeli ve kur isteği atılmamalı', async () => {
  global.fetch = jest.fn();
  const { result } = await renderHook(() => useCurrency(), {
    wrapper: makeWrapper('EUR'),
  });

  expect(result.current.convertAmount('10.00')).toBe(10);
  expect(result.current.convertAmount(null)).toBe(0);
  expect(global.fetch).not.toHaveBeenCalled();
  delete global.fetch;
});
