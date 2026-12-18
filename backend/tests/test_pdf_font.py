"""PDF yazı tipi uygulamanın kullandığı bütün harfleri ve para simgelerini yazabilmeli."""
from datetime import datetime

from fontTools.ttLib import TTFont

from app.core import i18n
from app.core.pdf_font import FONT_DIR
from app.services.money import SYMBOLS

API = "/api/v1"


def test_font_covers_every_language_and_currency_symbol():
    texts = "".join(SYMBOLS.values()) + "şŞğĞıİçÇöÖüÜ"
    for key, translations in i18n._PHRASES.items():
        texts += key + "".join(translations)
    needed = {c for c in texts if c.isprintable() and ord(c) < 0x2600}  # emoji hariç
    for name in ("DejaVuSans.ttf", "DejaVuSans-Bold.ttf"):
        cmap = TTFont(FONT_DIR / name).getBestCmap()
        assert sorted(c for c in needed if ord(c) not in cmap) == []


async def test_pdf_embeds_the_font_and_survives_unusual_names(client, test_user):
    headers = {"Authorization": f"Bearer {test_user['token']}"}
    await client.post(f"{API}/receipts/", headers=headers, json={
        "merchant_name": "Şişli Börekçisi Пятёрочка 中文 🍕 " + "çok uzun ad " * 5,
        "category": "food", "receipt_type": "expense", "total_amount": 10,
        "receipt_date": datetime.now().astimezone().isoformat(),
    })
    for language in ("tr", "ru"):
        await client.patch(f"{API}/users/me", json={"language_preference": language}, headers=headers)
        res = await client.get(f"{API}/receipts/export/pdf?mc=1", headers=headers)
        assert res.status_code == 200
        assert b"DejaVu" in res.content
