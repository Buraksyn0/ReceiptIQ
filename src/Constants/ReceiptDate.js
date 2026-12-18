// Fiş tarihini sunucuya gönderilecek ISO metnine çevirir.
//
// Neden öğlen 12:00? Seçilen/okunan tarih bir "gün"dür, saat bilgisi yoktur ve
// çoğu zaman yerel gece yarısı (00:00) olarak gelir. Türkiye'de (UTC+3) bu,
// sunucuda bir önceki günün 21:00'ı olur; ayın 1'ine denk gelen fişler
// önceki ayın bütçesine/raporuna sayılırdı. Öğlen 12:00 hiçbir saat diliminde
// günü kaydırmaz.
//
// Bugünün tarihi seçiliyse gerçek an korunur (ör. fişin kaydedildiği saat) — ama
// yalnızca o an UTC'de de aynı güne düşüyorsa. Taranan fişin "bugün 00:00" tarihi
// ya da gece yarısından hemen sonraki bir kayıt UTC'de düne düşer; onlar da 12:00 olur.
export const toReceiptDateISO = (date, now = new Date()) => {
  const d = date instanceof Date ? date : new Date(date);
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();

  if (sameDay && d.getUTCDate() === d.getDate()) return d.toISOString();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0, 0).toISOString();
};
