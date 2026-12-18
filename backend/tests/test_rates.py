"""Kur servisi çökünce her istek zaman aşımını beklememeli."""
from app.services import money
from app.services.money import get_rates as real_get_rates  # conftest sahtelemeden önceki asıl fonksiyon


async def test_failed_rate_lookup_is_not_retried_on_every_request(monkeypatch):
    calls = []

    class Broken:
        def __init__(self, *a, **k):
            pass

        async def __aenter__(self):
            calls.append(1)
            raise OSError("servis yok")

        async def __aexit__(self, *a):
            return False

    monkeypatch.setattr(money.httpx, "AsyncClient", Broken)
    monkeypatch.setattr(money, "_cache", {"at": 0.0, "rates": None, "failed_at": None})

    for _ in range(3):
        assert (await real_get_rates())["TRY"] == 1.0  # yedek kur
    assert len(calls) == 1

    money._cache["failed_at"] -= money._RETRY_SECONDS + 1  # bekleme süresi doldu
    await real_get_rates()
    assert len(calls) == 2
