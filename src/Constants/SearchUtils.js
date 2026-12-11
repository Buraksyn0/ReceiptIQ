import { CATEGORIES } from './Categories';

// Türkçe karakterleri sadeleştirip küçük harfe çevirir; böylece
// "gida", "GIDA", "Gıda" ve "gıda" aynı şeyi bulur.
const TR_FOLD = { 'ı': 'i', 'İ': 'i', 'I': 'i', 'ş': 's', 'Ş': 's', 'ğ': 'g', 'Ğ': 'g', 'ü': 'u', 'Ü': 'u', 'ö': 'o', 'Ö': 'o', 'ç': 'c', 'Ç': 'c' };

export const foldText = (value) =>
  String(value || '')
    .replace(/[ıİIşŞğĞüÜöÖçÇ]/g, (ch) => TR_FOLD[ch])
    .toLowerCase()
    .trim();

// İşlem; mağaza adı, kategori kodu ("food") veya kategorinin Türkçe adı ("Gıda")
// aramayla eşleşiyorsa listede kalır.
export const matchesTransactionSearch = (item, query) => {
  const q = foldText(query);
  if (!q) return true;

  const catMeta = CATEGORIES.find((c) => c.id === item.category || c.label.trim() === item.category);

  return (
    foldText(item.merchant_name).includes(q) ||
    foldText(item.category).includes(q) ||
    (catMeta ? foldText(catMeta.label).includes(q) : false)
  );
};
