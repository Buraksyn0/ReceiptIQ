"""
Para birimi: kullanıcı istediği dilde ve birimde kullanabilmeli, birim değiştirdikçe
tutarlar bozulmamalı. Test kurları: 1 EUR = 50 TL, 1 USD = 40 TL.
"""
from datetime import datetime

API = "/api/v1"


def _auth(user):
    return {"Authorization": f"Bearer {user['token']}"}


async def _use(client, user, currency):
    res = await client.patch(f"{API}/users/me", json={"currency_preference": currency}, headers=_auth(user))
    assert res.status_code == 200


async def _add(client, user, amount, category="market", **extra):
    body = {"category": category, "receipt_type": "expense", "total_amount": amount,
            "receipt_date": datetime.now().astimezone().isoformat(), **extra}
    res = await client.post(f"{API}/receipts/?mc=1", json=body, headers=_auth(user))
    assert res.status_code == 201, res.text
    return res.json()


async def _amounts(client, user, query="?mc=1"):
    res = await client.get(f"{API}/receipts/{query}", headers=_auth(user))
    return {r["merchant_name"]: float(r["total_amount"]) for r in res.json()}


async def test_switching_currency_back_and_forth(client, test_user):
    await _add(client, test_user, 500, merchant_name="Market")  # lirayla

    await _use(client, test_user, "EUR")
    assert await _amounts(client, test_user) == {"Market": 10.0}
    created = await _add(client, test_user, 10, merchant_name="Kahve")  # Euro'yla
    assert float(created["total_amount"]) == 10.0
    assert created["currency"] == "EUR"
    assert await _amounts(client, test_user) == {"Market": 10.0, "Kahve": 10.0}

    await _use(client, test_user, "USD")
    assert await _amounts(client, test_user) == {"Market": 12.5, "Kahve": 12.5}

    await _use(client, test_user, "TRY")
    assert await _amounts(client, test_user) == {"Market": 500.0, "Kahve": 500.0}


async def test_old_app_versions_keep_getting_turkish_lira(client, test_user):
    """mc=1 göndermeyen eski sürüm çeviriyi kendisi yapıyor; sunucu TL vermeli."""
    await _use(client, test_user, "EUR")
    await _add(client, test_user, 10, merchant_name="Kahve")
    assert await _amounts(client, test_user, query="") == {"Kahve": 500.0}


async def test_totals_budget_and_goal_in_chosen_currency(client, test_user):
    await client.post(f"{API}/budgets/?mc=1", json={"category": "market", "limit_amount": 1000}, headers=_auth(test_user))
    await client.post(f"{API}/goals/?mc=1", json={"title": "Laptop", "target_amount": 5000}, headers=_auth(test_user))
    await client.post(f"{API}/receipts/?mc=1", json={"category": "salary", "receipt_type": "income", "total_amount": 2000,
                      "receipt_date": datetime.now().astimezone().isoformat()}, headers=_auth(test_user))
    await _add(client, test_user, 500)

    await _use(client, test_user, "EUR")
    await _add(client, test_user, 5)

    categories = (await client.get(f"{API}/analytics/categories?mc=1", headers=_auth(test_user))).json()
    assert {c["category"]: c["total"] for c in categories}["market"] == 15.0
    budget = (await client.get(f"{API}/budgets/?mc=1", headers=_auth(test_user))).json()[0]
    assert (budget["limit_amount"], budget["spent_amount"]) == (20.0, 15.0)
    weekly = (await client.get(f"{API}/analytics/weekly-summary?mc=1", headers=_auth(test_user))).json()
    assert weekly["this_week"]["total"] == 15.0
    assert weekly["budget_status"]["total_limit"] == 20.0
    progress = (await client.get(f"{API}/goals/progress?mc=1", headers=_auth(test_user))).json()
    assert progress["goal"]["target_amount"] == 100.0
    assert progress["saved_amount"] == 25.0  # 40 gelir - 15 gider
    score = (await client.get(f"{API}/analytics/financial-score?mc=1", headers=_auth(test_user))).json()
    assert "75" in score["factors"][0]["description"]  # 15 / 20


async def test_editing_without_changing_amount_keeps_original(client, test_user):
    created = await _add(client, test_user, 500, merchant_name="Market")
    await _use(client, test_user, "EUR")

    # Yalnızca ad değişiyor; uygulama ekrandaki 10 €'yu geri gönderiyor
    res = await client.patch(f"{API}/receipts/{created['id']}?mc=1",
                             json={"merchant_name": "Manav", "total_amount": 10}, headers=_auth(test_user))
    assert res.json()["currency"] == "TRY"
    await _use(client, test_user, "TRY")
    assert await _amounts(client, test_user) == {"Manav": 500.0}

    # Tutar gerçekten değişirse yeni birimiyle kaydedilir
    await _use(client, test_user, "EUR")
    res = await client.patch(f"{API}/receipts/{created['id']}?mc=1", json={"total_amount": 12}, headers=_auth(test_user))
    assert (res.json()["currency"], float(res.json()["total_amount"])) == ("EUR", 12.0)


async def test_recurring_keeps_its_currency(client, test_user):
    await _use(client, test_user, "EUR")
    res = await client.post(
        f"{API}/recurring/?mc=1",
        json={"merchant_name": "Netflix", "amount": 10, "next_date": "2020-01-01T00:00:00Z"},
        headers=_auth(test_user),
    )
    assert res.json()["amount"] == 10.0
    await client.post(f"{API}/recurring/check?mc=1", headers=_auth(test_user))
    assert (await _amounts(client, test_user))["Netflix"] == 10.0
    await _use(client, test_user, "TRY")
    assert (await _amounts(client, test_user))["Netflix"] == 500.0


async def test_export_uses_chosen_currency(client, test_user):
    await _add(client, test_user, 500, merchant_name="Market")
    await _use(client, test_user, "EUR")
    text = (await client.get(f"{API}/receipts/export/csv?mc=1", headers=_auth(test_user))).content.decode("utf-8-sig")
    assert "10.00,EUR" in text
    pdf = await client.get(f"{API}/receipts/export/pdf?mc=1", headers=_auth(test_user))
    assert pdf.content.startswith(b"%PDF")
