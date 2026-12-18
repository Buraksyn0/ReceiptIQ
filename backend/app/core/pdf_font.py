"""
PDF yazı tipi. fpdf'in yerleşik yazı tipleri ş, ğ, ı, İ, Kiril harflerini ve ₺/€
simgelerini yazamaz; bu yüzden DejaVu Sans dosyaya gömülür
(lisans: app/assets/fonts/LICENSE-DejaVu.txt).
"""
from pathlib import Path

from fpdf import FPDF

FONT = "DejaVu"
FONT_DIR = Path(__file__).resolve().parents[1] / "assets" / "fonts"


def add_fonts(pdf: FPDF) -> None:
    pdf.add_font(FONT, "", FONT_DIR / "DejaVuSans.ttf")
    pdf.add_font(FONT, "B", FONT_DIR / "DejaVuSans-Bold.ttf")


def fit(pdf: FPDF, text: str, width: float) -> str:
    """Metni, şu anki yazı tipiyle `width` mm'lik hücreye sığacak kadar kısaltır."""
    room = width - 2 * pdf.c_margin
    if pdf.get_string_width(text) <= room:
        return text
    while text and pdf.get_string_width(text + "…") > room:
        text = text[:-1]
    return text.rstrip() + "…"
