import React, { createContext, useState, useEffect, useCallback, useRef } from 'react';
import * as SecureStore from 'expo-secure-store';
import { Platform, AppState } from 'react-native';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { apiUrl } from '../Constants/Config';

// Kullanıcı Ayarlar'dan bildirimi kapattıysa 'false' yazılır. Hiç dokunulmadıysa bildirim açıktır.
// Tercih KULLANICIYA bağlıdır: aynı telefonda başka biri giriş yapınca onun tercihi geçerli olur.
// (SecureStore anahtarlarında ':' kullanılamaz; harf, rakam, '.', '-', '_' olabilir.)
const notificationsKey = (userId) => `notificationsEnabled_${userId}`;

async function readNotificationsPreference(userId) {
  if (!userId) return true;
  try {
    return (await SecureStore.getItemAsync(notificationsKey(userId))) !== 'false';
  } catch (e) {
    return true;
  }
}

// Telefonun kendi bildirim izni verilmiş mi? (Simülatörde bildirim yok; anahtar yine de denenebilsin.)
async function readSystemPermissionGranted() {
  if (!Device.isDevice) return true;
  try {
    const perm = await Notifications.getPermissionsAsync();
    return perm?.status === 'granted';
  } catch (e) {
    return false;
  }
}

// Push token'ı al ve backend'e kaydet.
// Sonuç: 'registered' | 'off' (kullanıcı kapatmış) | 'unsupported' (simülatör) | 'denied' (izin yok) | 'error'
// force: kullanıcı anahtarı bilerek AÇIYOR; kayıtlı "kapalı" tercihini yok say.
async function registerPushToken(userToken, { userId, force = false } = {}) {
  try {
    if (!force && !(await readNotificationsPreference(userId))) return 'off';
    if (!Device.isDevice) return 'unsupported'; // Simülatörde çalışmaz

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
    if (finalStatus !== 'granted') return 'denied';

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'default',
        importance: Notifications.AndroidImportance.MAX,
      });
    }

    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ??
      Constants.easConfig?.projectId ??
      'b63d0b50-a4cc-4b1b-a3b5-cb557b91e756';

    const pushTokenData = await Notifications.getExpoPushTokenAsync({ projectId });
    const pushToken = pushTokenData.data;

    const res = await fetch(apiUrl('/users/me/push-token'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userToken}`,
      },
      body: JSON.stringify({ push_token: pushToken }),
    });
    return res?.ok === false ? 'error' : 'registered';
  } catch (e) {
    console.log('Push token hatası:', e?.message);
    return 'error';
  }
}

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [isLoading, setIsLoading] = useState(true);
  const [userToken, setUserToken] = useState(null);
  const [user, setUser] = useState(null);
  // Ayarlar'daki "Bildirimler" anahtarının durumu: tercih açık VE telefonun izni var
  const [notificationsEnabled, setNotificationsEnabledState] = useState(true);

  const userId = user?.id;

  const refreshNotificationsState = useCallback(async () => {
    const preferred = await readNotificationsPreference(userId);
    const granted = preferred ? await readSystemPermissionGranted() : false;
    setNotificationsEnabledState(preferred && granted);
  }, [userId]);

  useEffect(() => {
    refreshNotificationsState();
    // Kullanıcı iPhone Ayarlar'ından izni değiştirip uygulamaya dönünce anahtar doğru görünsün
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') refreshNotificationsState();
    });
    return () => sub.remove();
  }, [refreshNotificationsState]);

  // Token ile /users/me'yi çek
  const fetchUser = useCallback(async (token) => {
    try {
      const response = await fetch(apiUrl('/users/me'), {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.ok) {
        const data = await response.json();
        setUser(data);
        return data;
      }
      // Token bozuk veya süresi dolmuş — temizle
      if (response.status === 401) {
        await SecureStore.deleteItemAsync('userToken');
        setUserToken(null);
        setUser(null);
      }
    } catch (e) {
      console.log('AuthContext fetchUser hata:', e?.message);
    }
    return null;
  }, []);

  // Ekran sunucu cevabını beklemeden güncellensin (ör. karanlık mod anahtarı)
  const updateUser = useCallback((changes) => {
    setUser((prev) => (prev ? { ...prev, ...changes } : prev));
  }, []);

  const refreshUser = useCallback(async () => {
    if (userToken) {
      return fetchUser(userToken);
    }
    return null;
  }, [userToken, fetchUser]);

  // Açılışta kasayı kontrol et + kullanıcıyı çek
  const isLoggedIn = useCallback(async () => {
    try {
      setIsLoading(true);
      const token = await SecureStore.getItemAsync('userToken');
      if (token) {
        setUserToken(token);
        const me = await fetchUser(token);
        // Push token'ı tazele — uygulama yeniden açıldığında da güncel kalsın
        registerPushToken(token, { userId: me?.id });
      }
    } catch (e) {
      console.log('AuthContext kasa okuma hata:', e?.message);
    } finally {
      setIsLoading(false);
    }
  }, [fetchUser]);

  useEffect(() => {
    isLoggedIn();
  }, [isLoggedIn]);

  const login = async (token) => {
    setIsLoading(true);
    try {
      await SecureStore.setItemAsync('userToken', token);
      setUserToken(token);
      const me = await fetchUser(token);
      // Push token'ı arka planda al ve kaydet (hata olsa bile devam et)
      registerPushToken(token, { userId: me?.id });
    } catch (e) {
      console.log('AuthContext login hata:', e?.message);
    } finally {
      setIsLoading(false);
    }
  };

  // Bildirimleri aç/kapat. Sonuç: { ok: true } ya da { ok: false, reason: 'denied' | 'error' }
  // Anahtar yavaş internette tepkisiz kalmasın: önce ekranda döner, sunucu işi arkadan yapılır.
  // Başarısız olursa anahtar eski haline döner ve çağıran uyarı gösterir (Karanlık Mod anahtarıyla aynı yöntem).
  const notificationsBusy = useRef(false);

  const setNotificationsEnabled = useCallback(async (enabled) => {
    if (!userToken || !userId) return { ok: false, reason: 'error' };
    // İşlem sürerken gelen ikinci dokunuş yok sayılır; yoksa iki istek birbirini ezebilir
    if (notificationsBusy.current) return { ok: true, busy: true };
    notificationsBusy.current = true;
    setNotificationsEnabledState(enabled);
    const revert = (reason) => {
      setNotificationsEnabledState(!enabled);
      return { ok: false, reason };
    };
    try {
      if (enabled) {
        // Açmak telefonun iznini gerektirir; izin yoksa anahtar geri döner
        const result = await registerPushToken(userToken, { userId, force: true });
        if (result === 'denied' || result === 'error') return revert(result);
        await SecureStore.setItemAsync(notificationsKey(userId), 'true');
        return { ok: true };
      }
      // Kapatmak: sunucudaki token silinir. Silinemezse anahtar geri döner;
      // yoksa ekranda "kapalı" yazarken bildirim gelmeye devam ederdi.
      try {
        const res = await fetch(apiUrl('/users/me/push-token'), {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${userToken}` },
        });
        if (!res.ok) return revert('error');
      } catch (e) {
        return revert('error');
      }
      await SecureStore.setItemAsync(notificationsKey(userId), 'false');
      return { ok: true };
    } finally {
      notificationsBusy.current = false;
    }
  }, [userToken, userId]);

  const logout = async () => {
    setIsLoading(true);
    // Çıkış yapan cihaza bildirim gitmesin: sunucudaki bildirim kimliğini sil. Oturum henüz açıkken
    // yapılmalı. Başarısız olsa ya da yavaş kalsa da çıkışı engellemez (en çok 4 sn beklenir).
    if (userToken) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4000);
      try {
        await fetch(apiUrl('/users/me/push-token'), {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${userToken}` },
          signal: controller.signal,
        });
      } catch (e) {
        console.log('Çıkışta push token silinemedi:', e?.message);
      } finally {
        clearTimeout(timer);
      }
    }
    try {
      await SecureStore.deleteItemAsync('userToken');
    } catch (e) {
      console.log('AuthContext logout hata:', e?.message);
    } finally {
      setUserToken(null);
      setUser(null);
      setIsLoading(false);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        login, logout, refreshUser, updateUser, userToken, user, isLoading,
        notificationsEnabled, setNotificationsEnabled,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
