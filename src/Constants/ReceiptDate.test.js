import { toReceiptDateISO } from './ReceiptDate';

describe('toReceiptDateISO', () => {
  const now = new Date(2026, 11, 11, 15, 30, 0); // 11 Aralık 2026 15:30 (yerel)

  it('geçmiş bir günü öğlen 12:00 (yerel) olarak gönderir', () => {
    const midnight = new Date(2026, 11, 1, 0, 0, 0); // ayın 1'i, yerel gece yarısı
    const iso = toReceiptDateISO(midnight, now);
    const back = new Date(iso);

    expect(back.getFullYear()).toBe(2026);
    expect(back.getMonth()).toBe(11);
    expect(back.getDate()).toBe(1);
    expect(back.getHours()).toBe(12);
  });

  it('regresyon: ayın 1\'i, UTC\'ye çevrilince bir önceki aya kaymaz', () => {
    const midnight = new Date(2026, 11, 1, 0, 0, 0);
    const iso = toReceiptDateISO(midnight, now);

    // 12:00 yerel, ±11 saat içindeki her dilimde UTC'de de 1 Aralık'tır
    expect(iso.startsWith('2026-12-01')).toBe(true);
  });

  it('bugünün tarihinde gerçek anı korur', () => {
    expect(toReceiptDateISO(now, now)).toBe(now.toISOString());
  });

  it('regresyon: bugünün tarihli taranan fiş (00:00) UTC\'de düne düşmez', () => {
    const todayMidnight = new Date(2026, 11, 11, 0, 0, 0);
    expect(toReceiptDateISO(todayMidnight, now).startsWith('2026-12-11')).toBe(true);
  });

  it('ISO metni de kabul eder', () => {
    const iso = toReceiptDateISO(new Date(2026, 9, 15, 0, 0, 0).toISOString(), now);
    expect(new Date(iso).getDate()).toBe(15);
  });
});
