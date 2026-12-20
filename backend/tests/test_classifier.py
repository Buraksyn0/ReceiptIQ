"""Kategori kural motoru testleri.

Yaşanan hata: yakıt listesindeki kısa "po" kelimesi, fişte geçen "POŞET" ya da
"POS" yazısına da eşleşiyor ve "Şevikoğlu Market" fişi yakıt oluyordu.
"""
import pytest

from app.services.classifier import _keyword_classify


def cat(text: str):
    return _keyword_classify(text)[0]


# ---- Asıl hata: kelimenin ortasında eşleşme -------------------------------

def test_market_receipt_with_poset_and_pos_is_not_fuel():
    text = (
        "ŞEVİKOĞLU MARKET\n"
        "POŞET 0,25\n"
        "TOPLAM 120,00\n"
        "KREDİ KARTI POS NO 123"
    )
    assert cat(text) == "market"


def test_pos_alone_matches_nothing():
    assert cat("kredi kartı pos no 123") is None


def test_poset_alone_matches_nothing():
    assert cat("poşet 0,25") is None


def test_spagetti_is_not_personal_care():
    # "spa" kelimesi "spagetti" içinde eşleşiyordu
    assert cat("SPAGETTİ 2 x 30,00") != "personal_care"


# ---- Büyük/küçük harf ve Türkçe karakterler -------------------------------

@pytest.mark.parametrize("text", [
    "MİGROS", "MIGROS", "migros", "Migros",
    "BİM MARKET", "BIM MARKET", "bim market",
])
def test_brand_matches_regardless_of_case_and_dotted_i(text):
    assert cat(text) == "market"


def test_turkish_letters_fold_for_keywords():
    # "akaryakıt" anahtar kelimesi, noktasız ı yerine ASCII i ile yazılan fişte de bulunmalı
    assert cat("AKARYAKIT FATURASI") == "fuel"
    assert cat("akaryakit faturasi") == "fuel"


# ---- Yeni genel kural -----------------------------------------------------

@pytest.mark.parametrize("text", [
    "Şevikoğlu Market",
    "ŞEVİKOĞLU MARKET",
    "Yıldız Süpermarket",
    "ÖZ GÜVEN SUPERMARKET",
])
def test_name_containing_market_is_market(text):
    assert cat(text) == "market"


# ---- Var olan davranışlar bozulmamalı -------------------------------------

@pytest.mark.parametrize("text,expected", [
    ("SHELL\nKURŞUNSUZ 95 40,5 LT", "fuel"),
    ("OPET\nMOTORİN", "fuel"),
    ("PETROL OFİSİ\nBENZİN", "fuel"),
    ("PO 95 KURSUNSUZ", "fuel"),            # tek başına "PO" markası hâlâ çalışır
    ("BAĞCI ECZANESİ\nİLAÇ", "health"),
    ("STARBUCKS\nLATTE", "food"),
    ("İSTANBULKART DOLUM", "transport"),
    ("SPOR SALONU AYLIK ÜYELİK", "sports"),
    ("GRATIS\nŞAMPUAN", "personal_care"),
])
def test_existing_matches_still_work(text, expected):
    assert cat(text) == expected


def test_suffixed_words_still_match():
    # Türkçe ekler: "eczane" → "eczanesi" (kısa kelime kuralı uzun kelimeleri etkilemez)
    assert cat("güven eczanesi") == "health"


# ---- Kartlı fişlerin ortak alt kısmı kategoriyi bozmamalı ------------------

def test_card_slip_footer_does_not_trigger_transport_or_shopping():
    # "TAKSİTSİZ" → taksi, "Garanti BBVA" → garanti eşleşmesi yaşanmıştı
    assert cat("Garanti BBVA POS EMV SATIŞ (TAKSİTSİZ) MERSİS NO 0455") is None


def test_real_taxi_still_matches():
    assert cat("TAKSİ 45,00") == "transport"
    assert cat("BiTaksi yolculuk") == "transport"


def test_warranty_document_still_shopping():
    assert cat("garanti belgesi ektedir") == "shopping"


def test_real_grocery_receipt_with_bank_footer_is_market():
    # Gerçek bir fişin okunabilen satırları (mağaza adında "market" yok)
    text = (
        "HALİL ŞEVİKOĞLU PAZ GIDA VE T.C. A.Ş.\n"
        "DORİTOS ALTIN HASDOM 60,00\nRUFFLES ORIGINAL 80,00\nSPRİTE 1.5 LT 80,00\n"
        "BASKILI POŞET 1,00\nM KAVUN 104,75\nTOPKDV 9,86\nTOPLAM 325,75\n"
        "BANKA 325,75\nGaranti BBVA POS EMV SATIŞ (TAKSİTSİZ)"
    )
    assert cat(text) == "market"


def test_empty_text():
    assert _keyword_classify("")[0] is None
    assert _keyword_classify("   ")[0] is None
