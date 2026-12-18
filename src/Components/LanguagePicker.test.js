import { fireEvent, render } from '@testing-library/react-native';
import LanguagePicker from './LanguagePicker';
import { LanguageContext } from '../Context/LanguageContext';

jest.mock('../Context/AuthContext', () => ({
  AuthContext: require('react').createContext({}),
}));

test('listeden bir dil seçilince setLanguage çağrılmalı', async () => {
  const setLanguage = jest.fn();
  const { getByTestId } = await render(
    <LanguageContext.Provider value={{ t: {}, language: 'tr', setLanguage }}>
      <LanguagePicker />
    </LanguageContext.Provider>
  );

  await fireEvent.press(getByTestId('language-picker'));
  await fireEvent.press(getByTestId('language-de'));

  expect(setLanguage).toHaveBeenCalledWith('de');
});
