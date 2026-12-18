"""Seçilen dilin kayıttan itibaren korunması ve sunucu metinlerinin o dilde gelmesi."""


def _auth(user):
    return {"Authorization": f"Bearer {user['token']}"}


async def _set_language(client, user, lang):
    res = await client.patch("/api/v1/users/me", json={"language_preference": lang}, headers=_auth(user))
    assert res.status_code == 200


async def test_signup_keeps_selected_language(client, sent_verification_emails):
    res = await client.post(
        "/api/v1/auth/signup",
        json={"email": "hans@test.com", "password": "geheim123", "full_name": "Hans", "language_preference": "de"},
    )
    assert res.status_code == 200
    assert res.json()["language_preference"] == "de"


async def test_signup_without_language_defaults_to_turkish(client):
    """Eski uygulama sürümleri dil göndermez."""
    res = await client.post(
        "/api/v1/auth/signup", json={"email": "eski@test.com", "password": "sifre123", "full_name": "Eski"}
    )
    assert res.json()["language_preference"] == "tr"


async def test_score_texts_follow_user_language(client, test_user):
    await _set_language(client, test_user, "de")
    data = (await client.get("/api/v1/analytics/financial-score", headers=_auth(test_user))).json()
    assert data["factors"][0]["label"] == "Budgettreue"


async def test_weekly_summary_counts_each_limit_once(client, test_user):
    await client.post("/api/v1/budgets/", json={"category": "market", "limit_amount": 1000}, headers=_auth(test_user))
    for amount in (100, 200, 300):
        await client.post(
            "/api/v1/receipts/",
            json={"category": "market", "receipt_type": "expense", "total_amount": amount,
                  "receipt_date": __import__("datetime").datetime.now().astimezone().isoformat()},
            headers=_auth(test_user),
        )
    status = (await client.get("/api/v1/analytics/weekly-summary", headers=_auth(test_user))).json()["budget_status"]
    assert status["total_limit"] == 1000
    assert status["total_spent"] == 600


async def test_export_works_in_every_language(client, test_user):
    await client.post(
        "/api/v1/receipts/",
        json={"category": "market", "receipt_type": "expense", "total_amount": 50,
              "merchant_name": "Пятёрочка Café — ş"},
        headers=_auth(test_user),
    )
    first_header = {"tr": "Tarih", "en": "Date", "de": "Datum", "fr": "Date", "ru": "Дата"}
    for lang, header in first_header.items():
        await _set_language(client, test_user, lang)
        csv_res = await client.get("/api/v1/receipts/export/csv", headers=_auth(test_user))
        assert csv_res.status_code == 200
        assert csv_res.content.decode("utf-8-sig").startswith(header)
        pdf_res = await client.get("/api/v1/receipts/export/pdf", headers=_auth(test_user))
        assert pdf_res.status_code == 200
        assert pdf_res.content.startswith(b"%PDF")
