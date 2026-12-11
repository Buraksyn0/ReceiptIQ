import { foldText, matchesTransactionSearch } from './SearchUtils';

describe('foldText', () => {
  it('Türkçe karakterleri sadeleştirir ve küçük harfe çevirir', () => {
    expect(foldText('GIDA')).toBe('gida');
    expect(foldText('Gıda')).toBe('gida');
    expect(foldText('İŞLEM ÇÖĞÜŞ')).toBe('islem cogus');
  });

  it('boş değerlerde boş string döner', () => {
    expect(foldText(null)).toBe('');
    expect(foldText(undefined)).toBe('');
  });
});

describe('matchesTransactionSearch', () => {
  const starbucks = { merchant_name: 'Starbucks', category: 'food' };

  it('Türkçe kategori adıyla bulur (regresyon: "gıda" sonuç vermiyordu)', () => {
    expect(matchesTransactionSearch(starbucks, 'gıda')).toBe(true);
    expect(matchesTransactionSearch(starbucks, 'Gıda')).toBe(true);
  });

  it('aksansız yazımla da bulur', () => {
    expect(matchesTransactionSearch(starbucks, 'gida')).toBe(true);
  });

  it('kategori koduyla ve mağaza adıyla bulur', () => {
    expect(matchesTransactionSearch(starbucks, 'food')).toBe(true);
    expect(matchesTransactionSearch(starbucks, 'starb')).toBe(true);
  });

  it('eşleşmeyen aramada false döner', () => {
    expect(matchesTransactionSearch(starbucks, 'ulaşım')).toBe(false);
  });

  it('boş aramada her şeyi gösterir', () => {
    expect(matchesTransactionSearch(starbucks, '   ')).toBe(true);
  });

  it('kategorisi olmayan işlemde hata vermez', () => {
    expect(matchesTransactionSearch({ merchant_name: 'Migros' }, 'migros')).toBe(true);
  });
});
