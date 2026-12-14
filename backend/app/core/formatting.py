"""Kullanıcıya gösterilen metinlerde ortak biçimlendirme yardımcıları."""


def tr_number(value, decimals: int = 2) -> str:
    """
    Sayıyı Türkçe biçimle yazar: binlik ayracı nokta, ondalık ayracı virgül.

    Python'un `f"{x:,.2f}"` biçimi İngilizce (1,234.56) üretir. Bildirim, e-posta ve
    yapay zekâ asistanı bağlamında bu kalıbı kullanmak Türkçe kullanıcıya
    "₺1,000.00" gösterdiği için bunun yerine bu fonksiyon kullanılır → "1.000,00".
    """
    english = f"{float(value or 0):,.{decimals}f}"
    # Üç adımlı takas: önce virgülleri geçici işarete çevir ki noktayla karışmasın
    return english.replace(",", "\0").replace(".", ",").replace("\0", ".")


TR_MONTHS = [
    "", "Oca", "Şub", "Mar", "Nis", "May", "Haz",
    "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"
]
