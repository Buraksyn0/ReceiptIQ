import React, { useContext } from 'react';
import { renderHook, waitFor, act } from '@testing-library/react-native';
import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { AuthProvider, AuthContext } from './AuthContext';

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

// Varsayılan: Device.isDevice = false (simülatör) -> registerPushToken erken çıkar.
// Bildirim anahtarı testleri gerçek cihazı taklit etmek için mockIsDevice = true yapar.
let mockIsDevice = false;
jest.mock('expo-device', () => ({
  get isDevice() { return mockIsDevice; },
}));

jest.mock('expo-notifications', () => ({
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  setNotificationChannelAsync: jest.fn(),
  getExpoPushTokenAsync: jest.fn(),
  AndroidImportance: { MAX: 4 },
}));

jest.mock('expo-constants', () => ({
  expoConfig: { extra: { eas: { projectId: 'test-project-id' } } },
}));

function useAuth() {
  return useContext(AuthContext);
}

afterEach(() => {
  delete global.fetch;
  jest.clearAllMocks();
  mockIsDevice = false;
});

test('saklı token yoksa, isLoading false olmalı ve userToken null kalmalı', async () => {
  SecureStore.getItemAsync.mockResolvedValue(null);

  const { result } = await renderHook(() => useAuth(), {
    wrapper: AuthProvider,
  });

  await waitFor(() => {
    expect(result.current.isLoading).toBe(false);
  });
  expect(result.current.userToken).toBe(null);
});

test('login() çağrılınca token SecureStore\'a kaydedilmeli ve kullanıcı verisi çekilmeli', async () => {
  SecureStore.getItemAsync.mockResolvedValue(null);
  global.fetch = jest.fn(() =>
    Promise.resolve({
      ok: true,
      json: () => Promise.resolve({ id: '1', email: 'test@test.com' }),
    })
  );

  const { result } = await renderHook(() => useAuth(), {
    wrapper: AuthProvider,
  });

  await waitFor(() => expect(result.current.isLoading).toBe(false));

  await act(async () => {
    await result.current.login('sahte-token-123');
  });

  expect(SecureStore.setItemAsync).toHaveBeenCalledWith('userToken', 'sahte-token-123');
  expect(result.current.userToken).toBe('sahte-token-123');
  expect(result.current.user).toEqual({ id: '1', email: 'test@test.com' });
});

test('logout() çağrılınca token silinmeli ve state sıfırlanmalı', async () => {
  SecureStore.getItemAsync.mockResolvedValue(null);

  const { result } = await renderHook(() => useAuth(), {
    wrapper: AuthProvider,
  });

  await waitFor(() => expect(result.current.isLoading).toBe(false));

  await act(async () => {
    await result.current.logout();
  });

  expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith('userToken');
  expect(result.current.userToken).toBe(null);
  expect(result.current.user).toBe(null);
});


// ---- Bildirim anahtarı --------------------------------------------------------------------

const PUSH = 'ExponentPushToken[abc]';

/** SecureStore: userToken yok; verilen kullanıcı için bildirim tercihi ('false' = kullanıcı kapatmış) */
function storeWith(preference, userId = '1') {
  SecureStore.getItemAsync.mockImplementation((key) =>
    Promise.resolve(key === `notificationsEnabled_${userId}` ? preference : null)
  );
}

/** Her adresi kaydeder; push-token isteklerinin sonucu ayarlanabilir */
function recordingFetch({ pushOk = true, deleteOk = true, deleteThrows = false, userId = '1' } = {}) {
  const calls = [];
  global.fetch = jest.fn((url, options = {}) => {
    const method = options.method || 'GET';
    calls.push({ url, method, body: options.body, headers: options.headers });
    if (url.includes('/users/me/push-token')) {
      if (method === 'DELETE') {
        if (deleteThrows) return Promise.reject(new Error('ağ yok'));
        return Promise.resolve({ ok: deleteOk, status: deleteOk ? 204 : 500 });
      }
      return Promise.resolve({ ok: pushOk, status: pushOk ? 204 : 500 });
    }
    return Promise.resolve({ ok: true, json: () => Promise.resolve({ id: userId, email: 'a@b.c' }) });
  });
  return calls;
}

async function loggedIn() {
  const hook = await renderHook(() => useAuth(), { wrapper: AuthProvider });
  await waitFor(() => expect(hook.result.current.isLoading).toBe(false));
  await act(async () => { await hook.result.current.login('jwt'); });
  return hook;
}

function deviceWithPermission(status) {
  mockIsDevice = true;
  Notifications.getPermissionsAsync.mockResolvedValue({ status });
  Notifications.requestPermissionsAsync.mockResolvedValue({ status });
  Notifications.getExpoPushTokenAsync.mockResolvedValue({ data: PUSH });
}

test('bildirimleri kapatmak: sunucudaki token silinmeli ve tercih saklanmalı', async () => {
  deviceWithPermission('granted');
  storeWith(null);
  const calls = recordingFetch();
  const { result } = await loggedIn();
  await waitFor(() => expect(result.current.notificationsEnabled).toBe(true));

  let outcome;
  await act(async () => { outcome = await result.current.setNotificationsEnabled(false); });

  expect(outcome).toEqual({ ok: true });
  const del = calls.find((c) => c.method === 'DELETE');
  expect(del.url).toContain('/users/me/push-token');
  expect(del.headers.Authorization).toBe('Bearer jwt');
  expect(SecureStore.setItemAsync).toHaveBeenCalledWith('notificationsEnabled_1', 'false');
  expect(result.current.notificationsEnabled).toBe(false);
});

test('bildirimleri kapatmak: sunucu hata verirse anahtar kapanmamalı (yoksa bildirim gelmeye devam eder)', async () => {
  deviceWithPermission('granted');
  storeWith(null);
  recordingFetch({ deleteOk: false });
  const { result } = await loggedIn();

  let outcome;
  await act(async () => { outcome = await result.current.setNotificationsEnabled(false); });

  expect(outcome).toEqual({ ok: false, reason: 'error' });
  expect(SecureStore.setItemAsync).not.toHaveBeenCalledWith('notificationsEnabled_1', 'false');
  expect(result.current.notificationsEnabled).toBe(true);
});

test('bildirimleri kapatmak: internet yoksa (istek atılamazsa) anahtar kapanmamalı', async () => {
  deviceWithPermission('granted');
  storeWith(null);
  recordingFetch({ deleteThrows: true });
  const { result } = await loggedIn();

  let outcome;
  await act(async () => { outcome = await result.current.setNotificationsEnabled(false); });

  expect(outcome).toEqual({ ok: false, reason: 'error' });
  expect(result.current.notificationsEnabled).toBe(true);
});

test('bildirimleri açmak: kapalı tercihi yok sayılıp token yeniden kaydedilmeli', async () => {
  deviceWithPermission('granted');
  storeWith('false'); // kullanıcı daha önce kapatmış
  const calls = recordingFetch();
  const { result } = await loggedIn();
  expect(calls.filter((c) => c.url.includes('push-token'))).toEqual([]); // girişte kayıt YOK
  expect(result.current.notificationsEnabled).toBe(false);

  let outcome;
  await act(async () => { outcome = await result.current.setNotificationsEnabled(true); });

  expect(outcome).toEqual({ ok: true });
  const post = calls.find((c) => c.url.includes('push-token') && c.method === 'POST');
  expect(JSON.parse(post.body)).toEqual({ push_token: PUSH });
  expect(SecureStore.setItemAsync).toHaveBeenCalledWith('notificationsEnabled_1', 'true');
  expect(result.current.notificationsEnabled).toBe(true);
});

test('bildirimleri açmak: telefonun izni yoksa anahtar açılmamalı', async () => {
  deviceWithPermission('denied');
  storeWith('false');
  recordingFetch();
  const { result } = await loggedIn();

  let outcome;
  await act(async () => { outcome = await result.current.setNotificationsEnabled(true); });

  expect(outcome).toEqual({ ok: false, reason: 'denied' });
  expect(SecureStore.setItemAsync).not.toHaveBeenCalledWith('notificationsEnabled_1', 'true');
  expect(result.current.notificationsEnabled).toBe(false);
});

test('giriş yapınca (tercih açıkken) token kaydedilmeli; kullanıcı kapatmışsa kaydedilmemeli', async () => {
  deviceWithPermission('granted');
  storeWith(null);
  const calls = recordingFetch();
  await loggedIn();
  await waitFor(() => expect(calls.some((c) => c.url.includes('push-token') && c.method === 'POST')).toBe(true));
});

test('telefonun bildirim izni kapalıysa anahtar kapalı görünmeli', async () => {
  deviceWithPermission('denied');
  storeWith(null); // tercih açık ama iPhone izni yok
  recordingFetch();
  const { result } = await renderHook(() => useAuth(), { wrapper: AuthProvider });
  await waitFor(() => expect(result.current.isLoading).toBe(false));
  await waitFor(() => expect(result.current.notificationsEnabled).toBe(false));
});

test('giriş: bir kullanıcının kapalı tercihi, aynı telefondaki başka kullanıcıyı etkilememeli', async () => {
  deviceWithPermission('granted');
  storeWith('false', '1'); // yalnızca 1 numaralı kullanıcı kapatmış
  const calls = recordingFetch({ userId: '2' }); // şimdi 2 numaralı kullanıcı giriş yapıyor
  const { result } = await loggedIn();

  await waitFor(() => expect(calls.some((c) => c.url.includes('push-token') && c.method === 'POST')).toBe(true));
  await waitFor(() => expect(result.current.notificationsEnabled).toBe(true));
});

test('çıkış: sunucudaki bildirim kimliği silinmeli ve oturum kapanmalı', async () => {
  storeWith(null);
  const calls = recordingFetch();
  const { result } = await loggedIn();
  expect(result.current.userToken).toBe('jwt');

  await act(async () => { await result.current.logout(); });

  const del = calls.find((c) => c.method === 'DELETE' && c.url.includes('/users/me/push-token'));
  expect(del.headers.Authorization).toBe('Bearer jwt');
  expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith('userToken');
  expect(result.current.userToken).toBe(null);
});

test('çıkış: sunucuya ulaşılamasa bile oturum kapanmalı (çıkış engellenmemeli)', async () => {
  storeWith(null);
  recordingFetch({ deleteThrows: true });
  const { result } = await loggedIn();

  await act(async () => { await result.current.logout(); });

  expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith('userToken');
  expect(result.current.userToken).toBe(null);
  expect(result.current.isLoading).toBe(false);
});

test('bildirimleri kapatmak: sunucu cevap vermeden anahtar hemen dönmeli, işlem sürerken ikinci dokunuş yok sayılmalı', async () => {
  // Hata: anahtar sunucu cevabını bekleyip geç dönüyordu (yavaş internette tepkisiz görünüyordu)
  deviceWithPermission('granted');
  storeWith(null);
  recordingFetch();
  const realFetch = global.fetch;
  let release;
  global.fetch = jest.fn((url, options = {}) => {
    if (options.method === 'DELETE') {
      return new Promise((resolve) => { release = () => resolve({ ok: true, status: 204 }); });
    }
    return realFetch(url, options);
  });
  const { result } = await loggedIn();
  await waitFor(() => expect(result.current.notificationsEnabled).toBe(true));

  let pending;
  await act(async () => { pending = result.current.setNotificationsEnabled(false); });

  // sunucu henüz cevap vermedi, anahtar çoktan döndü
  expect(result.current.notificationsEnabled).toBe(false);
  expect(SecureStore.setItemAsync).not.toHaveBeenCalledWith('notificationsEnabled_1', 'false');

  let second;
  await act(async () => { second = await result.current.setNotificationsEnabled(true); });
  expect(second).toEqual({ ok: true, busy: true });
  expect(result.current.notificationsEnabled).toBe(false);

  await act(async () => { release(); await pending; });
  expect(SecureStore.setItemAsync).toHaveBeenCalledWith('notificationsEnabled_1', 'false');
  expect(result.current.notificationsEnabled).toBe(false);
  expect(global.fetch.mock.calls.filter(([, o]) => o?.method === 'DELETE')).toHaveLength(1);
});
