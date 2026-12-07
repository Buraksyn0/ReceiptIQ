import { useContext } from 'react';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

/**
 * Sistemin alt çubuğunun (gezinme çubuğu / ana ekran çizgisi) yüksekliği.
 *
 * Android'de uygulama tam ekran (edge-to-edge) çalıştığı için alttaki düğmeler ve
 * açılır pencerelerin düğmeleri gezinme çubuğunun altında kalabiliyor; bu değer kadar
 * boşluk bırakılır. Sağlayıcı yoksa (ör. testlerde) 0 döner.
 */
export function useBottomInset() {
  const insets = useContext(SafeAreaInsetsContext);
  return insets?.bottom ?? 0;
}

/** Üst (durum çubuğu) ve alt (gezinme çubuğu) boşluklar; sağlayıcı yoksa ikisi de 0. */
export function useInsets() {
  const insets = useContext(SafeAreaInsetsContext);
  return { top: insets?.top ?? 0, bottom: insets?.bottom ?? 0 };
}
