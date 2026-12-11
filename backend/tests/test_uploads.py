"""
confirm_upload_as_receipt uç noktası testleri — dosya yükleme/OCR
adımlarını atlayıp, veritabanına doğrudan "OCR'ı bitmiş" bir UploadedFile
kaydı ekleyerek, onay (confirm) adımının kendisini test ediyoruz.
"""
import uuid

from sqlalchemy import select

from app.models.uploaded_file import UploadedFile
from app.models.receipt import Receipt


async def _get_user_id(client, token):
    res = await client.get("/api/v1/users/me", headers={"Authorization": f"Bearer {token}"})
    return uuid.UUID(res.json()["id"])


async def _create_upload(db_session, user_id, status="done", receipt_id=None):
    upload = UploadedFile(
        user_id=user_id,
        original_filename="fis.jpg",
        mime_type="image/jpeg",
        size_bytes=1234,
        sha256="a" * 64,
        storage_path="/tmp/fake/fis.jpg",
        status=status,
        text_content="MIGROS\nTOPLAM: 100.00 TL",
        receipt_id=receipt_id,
    )
    db_session.add(upload)
    await db_session.commit()
    await db_session.refresh(upload)
    return upload


async def test_confirm_upload_creates_receipt(client, db_session, test_user):
    auth_headers = {"Authorization": f"Bearer {test_user['token']}"}
    user_id = await _get_user_id(client, test_user["token"])
    upload = await _create_upload(db_session, user_id, status="done")

    res = await client.post(
        f"/api/v1/receipts/upload/{upload.id}/confirm",
        json={
            "merchant_name": "Migros",
            "total_amount": 100.0,
            "receipt_type": "expense",
            "category": "market",
        },
        headers=auth_headers,
    )

    assert res.status_code == 201
    data = res.json()
    assert data["merchant_name"] == "Migros"
    assert data["source_file_id"] == str(upload.id)

    # UploadedFile.receipt_id gerçekten set edilmiş mi doğrula
    refreshed = await db_session.execute(select(UploadedFile).where(UploadedFile.id == upload.id))
    refreshed_upload = refreshed.scalars().first()
    assert refreshed_upload.receipt_id == uuid.UUID(data["id"])


async def test_confirm_upload_not_done_is_rejected(client, db_session, test_user):
    """OCR henüz bitmemiş (status != 'done') bir upload onaylanamamalı."""
    auth_headers = {"Authorization": f"Bearer {test_user['token']}"}
    user_id = await _get_user_id(client, test_user["token"])
    upload = await _create_upload(db_session, user_id, status="pending")

    res = await client.post(
        f"/api/v1/receipts/upload/{upload.id}/confirm",
        json={"merchant_name": "Migros", "total_amount": 100.0, "category": "market"},
        headers=auth_headers,
    )

    assert res.status_code == 409


async def test_confirm_upload_already_confirmed_is_rejected(client, db_session, test_user):
    """Zaten bir fişe dönüştürülmüş bir upload ikinci kez onaylanamamalı."""
    auth_headers = {"Authorization": f"Bearer {test_user['token']}"}
    user_id = await _get_user_id(client, test_user["token"])

    # Önce gerçek bir fiş oluşturup upload'a bağlayalım
    receipt = Receipt(user_id=user_id, merchant_name="Eski Fiş", total_amount=50)
    db_session.add(receipt)
    await db_session.flush()
    upload = await _create_upload(db_session, user_id, status="done", receipt_id=receipt.id)

    res = await client.post(
        f"/api/v1/receipts/upload/{upload.id}/confirm",
        json={"merchant_name": "Migros", "total_amount": 100.0, "category": "market"},
        headers=auth_headers,
    )

    assert res.status_code == 409


# ── Yinelenen görsel (SHA-256) davranışı ────────────────────────────────────

def _jpeg_bytes():
    import io
    from PIL import Image

    buf = io.BytesIO()
    Image.new("RGB", (40, 40), "white").save(buf, format="JPEG")
    return buf.getvalue()


async def _upload(client, token, content):
    return await client.post(
        "/api/v1/receipts/upload/",
        files={"file": ("fis.jpg", content, "image/jpeg")},
        headers={"Authorization": f"Bearer {token}"},
    )


async def test_duplicate_upload_returns_existing_record(client, test_user, tmp_path, monkeypatch):
    """Aynı görsel başarıyla işlenmişse (done) yeniden işlenmez, eski kayıt döner."""
    from app.core.config import settings
    from app.api.endpoints import uploads as uploads_module

    monkeypatch.setattr(settings, "STORAGE_DIR", str(tmp_path))

    async def noop(_upload_id):
        return None

    monkeypatch.setattr(uploads_module, "process_upload", noop)

    first = await _upload(client, test_user["token"], _jpeg_bytes())
    assert first.status_code == 202
    first_id = first.json()["id"]

    second = await _upload(client, test_user["token"], _jpeg_bytes())
    assert second.json()["id"] == first_id


async def test_failed_upload_is_reprocessed_when_same_image_is_sent_again(
    client, db_session, test_user, tmp_path, monkeypatch
):
    """
    Bir görsel OCR hatasıyla 'failed' olduysa, aynı görsel tekrar yüklenince eski
    hata geri verilmemeli; kayıt yeniden oluşturulup işleme alınmalı.
    """
    from app.core.config import settings
    from app.api.endpoints import uploads as uploads_module

    monkeypatch.setattr(settings, "STORAGE_DIR", str(tmp_path))

    async def noop(_upload_id):
        return None

    monkeypatch.setattr(uploads_module, "process_upload", noop)

    first = await _upload(client, test_user["token"], _jpeg_bytes())
    first_id = uuid.UUID(first.json()["id"])

    # İlk deneme OCR hatasıyla bitti
    row = (await db_session.execute(select(UploadedFile).where(UploadedFile.id == first_id))).scalars().first()
    row.status = "failed"
    row.error_message = "OCR: geçici hata"
    await db_session.commit()

    second = await _upload(client, test_user["token"], _jpeg_bytes())
    assert second.status_code == 202
    data = second.json()
    assert data["id"] != str(first_id)
    assert data["status"] == "pending"

    # Eski başarısız kayıt silinmiş, sadece yeni kayıt kalmış olmalı
    db_session.expire_all()
    remaining = (await db_session.execute(select(UploadedFile))).scalars().all()
    assert len(remaining) == 1


async def test_failed_ocr_stores_user_friendly_message_not_raw_error(
    db_session, test_user, client, monkeypatch
):
    """
    OCR sağlayıcısı ham/teknik bir hata verse bile kullanıcıya giden
    error_message sade olmalı (Google proje numarası, JSON dökümü vb. sızmamalı).
    """
    from app.services import upload_processor
    from app.services.ocr.base import OCRError

    user_id = await _get_user_id(client, test_user["token"])
    upload = await _create_upload(db_session, user_id, status="pending")

    class _Boom:
        name = "google_vision"

        def extract_text(self, _path):
            raise OCRError("403 BILLING_DISABLED project #704157616565 consoleUrl: https://...")

    monkeypatch.setattr(upload_processor, "get_ocr_provider", lambda: _Boom())
    # process_upload kendi DB oturumunu açar; testte test veritabanına yönlendir
    from conftest import TestSessionLocal
    monkeypatch.setattr(upload_processor, "AsyncSessionLocal", TestSessionLocal)

    upload_id = upload.id
    await upload_processor.process_upload(upload_id)

    db_session.expire_all()
    row = (await db_session.execute(select(UploadedFile).where(UploadedFile.id == upload_id))).scalars().first()
    assert row.status == "failed"
    assert row.error_message == upload_processor.OCR_USER_MESSAGE
    assert "704157616565" not in row.error_message
    assert "BILLING" not in row.error_message
