"""Bildirim anahtarı: açılınca token kaydedilir, kapatılınca silinir (sunucu artık push göndermez)."""
from app.services import push_service

API = "/api/v1"
TOKEN = "ExponentPushToken[abc123]"


def _auth(user):
    return {"Authorization": f"Bearer {user['token']}"}


async def _me(client, user):
    res = await client.get(f"{API}/users/me?mc=1", headers=_auth(user))
    assert res.status_code == 200
    return res.json()


async def test_token_can_be_saved_and_deleted(client, test_user):
    res = await client.post(f"{API}/users/me/push-token", json={"push_token": TOKEN}, headers=_auth(test_user))
    assert res.status_code == 204
    assert (await _me(client, test_user))["push_token"] == TOKEN

    res = await client.delete(f"{API}/users/me/push-token", headers=_auth(test_user))
    assert res.status_code == 204
    assert (await _me(client, test_user))["push_token"] is None


async def test_deleting_twice_is_fine(client, test_user):
    for _ in range(2):
        res = await client.delete(f"{API}/users/me/push-token", headers=_auth(test_user))
        assert res.status_code == 204
    assert (await _me(client, test_user))["push_token"] is None


async def test_delete_requires_login(client):
    res = await client.delete(f"{API}/users/me/push-token")
    assert res.status_code == 401


async def test_without_token_no_push_is_sent(monkeypatch):
    """Token silindiyse send_push hiçbir yere istek atmaz."""
    sent = []

    class Boom:
        def __init__(self, *a, **k):
            sent.append("istemci açıldı")

    monkeypatch.setattr(push_service.httpx, "AsyncClient", Boom)
    await push_service.send_push(None, "başlık", "gövde")
    await push_service.send_push("", "başlık", "gövde")
    assert sent == []
