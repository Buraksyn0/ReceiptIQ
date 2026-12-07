import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Keyboard, Platform } from 'react-native';

/**
 * Klavye açılınca içeriği klavyenin üstüne iten ortak sarmalayıcı.
 *
 * Neden `KeyboardAvoidingView`i doğrudan kullanmıyoruz?
 * Android'de uygulama tam ekran (edge-to-edge) çalışıyor; pencere klavyeye göre
 * kendiliğinden küçülüp küçülmeyeceği cihaza ve Android sürümüne göre değişiyor.
 * - `behavior="padding"` klavyenin ekranı ne kadar kapattığını ölçüp bu kadar boşluk bırakır;
 *   pencere zaten küçüldüyse ek boşluk eklemez, yani iki durumda da doğru çalışır.
 * - Klavye kapanınca Android gezinme çubuğu kadar artık boşluk kalıyordu;
 *   bu yüzden Android'de yalnızca klavye açıkken devrede tutuyoruz.
 */
export default function KeyboardAvoider({ children, style, ...rest }) {
  const [keyboardVisible, setKeyboardVisible] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'android') return undefined;
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardVisible(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardVisible(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  return (
    <KeyboardAvoidingView
      behavior="padding"
      enabled={Platform.OS === 'ios' || keyboardVisible}
      style={style}
      {...rest}
    >
      {children}
    </KeyboardAvoidingView>
  );
}
