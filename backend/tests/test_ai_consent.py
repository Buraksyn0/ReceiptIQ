"""
Yapay zekâ izni: izin yoksa fiş görseli Google'a, fiş metni ve sorular OpenAI'ye gitmemeli.
Uygunsuz cevap bildirilebilmeli.
"""
from datetime import datetime

import pytest
from sqlalchemy import func, select

from app.models.ai_report import AiReport
from app.services import vector_store

API = "/api/v1"


def _auth(user):
    return {"Authorization": f"Bearer {user['token']}"}


@pytest.fixture
def indexed(monkeypatch):
    """OpenAI'ye giden arama dizini çağrılarını ve silmeleri yakalar."""
    calls = {"index": [], "deleted_users": []}
    monkeypatch.setattr(vector_store, "index_receipt", lambda **kw: calls["index"].append(kw) or True)
    monkeypatch.setattr(vector_store, "delete_user_receipts", lambda uid: calls["deleted_users"].append(uid) or True)
    return calls


async def _consent(client, user, value):
    res = await client.patch(f"{API}/users/me?mc=1", json={"ai_consent": value}, headers=_auth(user))
    assert res.status_code == 200 and res.json()["ai_consent"] is value


async def _add(client, user, query="?mc=1"):
    res = await client.post(f"{API}/receipts/{query}", headers=_auth(user), json={
        "merchant_name": "Migros", "category": "market", "receipt_type": "expense",
        "total_amount": 100, "receipt_date": datetime.now().astimezone().isoformat(),
    })
    assert res.status_code == 201, res.text


async def test_nothing_is_sent_before_permission(client, test_user, indexed):
    me = (await client.get(f"{API}/users/me?mc=1", headers=_auth(test_user))).json()
    assert me["ai_consent"] is None

    await _add(client, test_user)  # elle giriş çalışır ama metin dışarı gitmez
    assert indexed["index"] == []

    for path in ("/chat/", "/chat/savings", "/chat/financial-score"):
        res = await client.post(f"{API}{path}?mc=1", json={"question": "merhaba"}, headers=_auth(test_user))
        assert res.status_code == 403, path
    assert (await client.get(f"{API}/chat/insight?mc=1", headers=_auth(test_user))).status_code == 403
    upload = await client.post(f"{API}/receipts/upload/?mc=1", headers=_auth(test_user),
                               files={"file": ("a.jpg", b"x", "image/jpeg")})
    assert upload.status_code == 403
    assert (await client.post(f"{API}/receipts/reindex?mc=1", headers=_auth(test_user))).status_code == 403


async def test_permission_can_be_given_and_withdrawn(client, test_user, indexed):
    await _consent(client, test_user, True)
    await _add(client, test_user)
    assert len(indexed["index"]) == 1

    await _consent(client, test_user, False)
    assert len(indexed["deleted_users"]) == 1  # arama kopyaları silinir
    await _add(client, test_user)
    await _add(client, test_user, query="")  # reddettiyse eski sürümden de gitmez
    assert len(indexed["index"]) == 1


async def test_old_app_versions_keep_working(client, test_user, indexed):
    """Kapalı testteki eski sürümde izin ekranı yok; mc=1 göndermediği için engellenmez."""
    await _add(client, test_user, query="")
    assert len(indexed["index"]) == 1


async def test_report_is_stored_and_emailed(client, test_user, db_session, sent_ai_reports):
    body = {"question": "bütçem?", "answer": "<b>uygunsuz</b> cevap", "source": "score"}
    res = await client.post(f"{API}/chat/report?mc=1", json=body, headers=_auth(test_user))
    assert res.status_code == 201
    assert sent_ai_reports[0][1:] == ("score", "bütçem?", "<b>uygunsuz</b> cevap")
    assert (await db_session.execute(select(func.count(AiReport.id)))).scalar() == 1

    # Hesap silinince bildirim de silinir
    assert (await client.delete(f"{API}/users/me", headers=_auth(test_user))).status_code == 204
    assert (await db_session.execute(select(func.count(AiReport.id)))).scalar() == 0


async def test_report_has_a_daily_limit(client, test_user):
    for _ in range(20):
        assert (await client.post(f"{API}/chat/report", json={"answer": "x"}, headers=_auth(test_user))).status_code == 201
    assert (await client.post(f"{API}/chat/report", json={"answer": "x"}, headers=_auth(test_user))).status_code == 429


async def test_report_email_escapes_user_text(monkeypatch):
    from app.services import email_service

    captured = {}

    async def fake(to, subject, html):
        captured.update(to=to, html=html)
        return True

    monkeypatch.setattr(email_service, "_send", fake)
    await email_service.send_ai_report_email("a@b.com", "chat", "<script>", "cevap")
    assert captured["to"] == "destek@receiptiqapp.com"
    assert "<script>" not in captured["html"] and "&lt;script&gt;" in captured["html"]
