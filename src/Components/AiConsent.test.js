import React from 'react';
import { Alert, Text } from 'react-native';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import withAiConsent from './AiConsent';
import ReportAnswerButton from './ReportAnswerButton';
import { AuthContext } from '../Context/AuthContext';

jest.mock('../Context/AuthContext', () => ({
  AuthContext: require('react').createContext({}),
}));
jest.mock('../Context/ThemeContext', () => ({
  useTheme: () => ({ colors: { background: '#fff', textMain: '#000', textSecondary: '#666' } }),
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }) => children,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const Gated = withAiConsent(() => <Text>korunan ekran</Text>);
const navigation = { goBack: jest.fn(), navigate: jest.fn() };

function renderWith(value, ui) {
  return render(<AuthContext.Provider value={value}>{ui}</AuthContext.Provider>);
}

afterEach(() => {
  delete global.fetch;
  jest.clearAllMocks();
});

test('izin yokken korunan ekran açılmamalı ve hiçbir istek atılmamalı', async () => {
  global.fetch = jest.fn();
  const { queryByText, getByText } = await renderWith(
    { user: { ai_consent: null }, userToken: 't' }, <Gated navigation={navigation} />,
  );

  expect(queryByText('korunan ekran')).toBeNull();
  expect(getByText('Yapay zekâ özellikleri için iznin gerekiyor')).toBeTruthy();
  expect(global.fetch).not.toHaveBeenCalled();
});

test('"İzin veriyorum" izni sunucuya yazmalı ve kullanıcıyı yenilemeli', async () => {
  global.fetch = jest.fn(() => Promise.resolve({ ok: true }));
  const refreshUser = jest.fn();
  const { getByTestId } = await renderWith(
    { user: { ai_consent: false }, userToken: 't', refreshUser }, <Gated navigation={navigation} />,
  );

  await fireEvent.press(getByTestId('ai-consent-allow'));

  await waitFor(() => expect(refreshUser).toHaveBeenCalled());
  expect(JSON.parse(global.fetch.mock.calls[0][1].body)).toEqual({ ai_consent: true });
});

test('"Şimdi değil" geri dönmeli', async () => {
  const { getByTestId } = await renderWith(
    { user: { ai_consent: null }, userToken: 't' }, <Gated navigation={navigation} />,
  );
  await fireEvent.press(getByTestId('ai-consent-later'));
  expect(navigation.goBack).toHaveBeenCalled();
});

test('kullanıcı bilgisi yüklenemezse yeniden denenmeli ve geri dönülebilmeli', async () => {
  const refreshUser = jest.fn();
  const { getByTestId } = await renderWith(
    { user: null, userToken: 't', refreshUser }, <Gated navigation={navigation} />,
  );
  expect(refreshUser).toHaveBeenCalled();
  await fireEvent.press(getByTestId('ai-consent-back'));
  expect(navigation.goBack).toHaveBeenCalled();
});

test('izin verilmişse ekran doğrudan açılmalı', async () => {
  const { getByText } = await renderWith(
    { user: { ai_consent: true }, userToken: 't' }, <Gated navigation={navigation} />,
  );
  expect(getByText('korunan ekran')).toBeTruthy();
});

test('cevap bildirme: onaydan sonra soru ve cevap sunucuya gönderilmeli', async () => {
  global.fetch = jest.fn(() => Promise.resolve({ ok: true }));
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const { getByTestId, getByText } = await renderWith(
    { userToken: 't' }, <ReportAnswerButton answer="kötü cevap" question="soru" source="chat" />,
  );

  await fireEvent.press(getByTestId('report-answer'));
  expect(global.fetch).not.toHaveBeenCalled();
  await alert.mock.calls[0][2][1].onPress();

  await waitFor(() => expect(getByText('Bildirildi')).toBeTruthy());
  expect(JSON.parse(global.fetch.mock.calls[0][1].body))
    .toEqual({ answer: 'kötü cevap', question: 'soru', source: 'chat' });
});
