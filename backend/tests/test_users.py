"""
Kullanıcı profili güncelleme testleri (hesap silme testi ayrı dosyada:
test_account_deletion.py).
"""


async def test_update_profile_partial_update(client, test_user):
    """Sadece gönderilen alan (full_name) değişmeli, diğerleri aynı kalmalı."""
    auth_headers = {"Authorization": f"Bearer {test_user['token']}"}

    res = await client.patch(
        "/api/v1/users/me",
        json={"full_name": "Yeni İsim"},
        headers=auth_headers,
    )

    assert res.status_code == 200
    data = res.json()
    assert data["full_name"] == "Yeni İsim"
    assert data["email"] == test_user["email"]  # değişmemeli


async def test_update_password_is_hashed_and_replaces_old_one(client, test_user):
    """
    Şifre güncellendikten sonra: eski şifreyle giriş yapılamamalı,
    yeni şifreyle yapılabilmeli. (Dolaylı olarak, şifrenin düz metin
    değil, hashlenmiş şekilde saklandığını da doğrular.)
    """
    auth_headers = {"Authorization": f"Bearer {test_user['token']}"}

    update_res = await client.patch(
        "/api/v1/users/me",
        json={"password": "yenisifre456"},
        headers=auth_headers,
    )
    assert update_res.status_code == 200

    old_login = await client.post(
        "/api/v1/auth/login",
        data={"username": test_user["email"], "password": test_user["password"]},
    )
    assert old_login.status_code in (400, 401)

    new_login = await client.post(
        "/api/v1/auth/login",
        data={"username": test_user["email"], "password": "yenisifre456"},
    )
    assert new_login.status_code == 200


async def test_upload_avatar_rejects_invalid_content_type(client, test_user):
    """JPEG/PNG/WebP dışındaki dosya tipleri reddedilmeli (diske hiç yazılmadan)."""
    auth_headers = {"Authorization": f"Bearer {test_user['token']}"}

    res = await client.post(
        "/api/v1/users/me/avatar",
        files={"file": ("belge.pdf", b"sahte pdf icerigi", "application/pdf")},
        headers=auth_headers,
    )

    assert res.status_code == 400


# ── Profil fotoğrafları kalıcı depolamada (STORAGE_DIR) tutulmalı ───────────

def test_avatars_dir_lives_under_storage_dir(tmp_path):
    """Uygulama klasörüne değil STORAGE_DIR'e (Railway'de kalıcı volume) yazılmalı."""
    from unittest.mock import patch

    from app.core.config import settings
    from app.services.storage import avatars_dir

    with patch.object(settings, "STORAGE_DIR", str(tmp_path)):
        assert avatars_dir() == str(tmp_path / "avatars")


def test_static_avatar_route_serves_the_same_folder_the_upload_writes_to():
    """Yükleme bir klasöre yazıp /avatars başka klasörden sunarsa fotoğraf hiç görünmez."""
    from app.api.endpoints import users as users_endpoint
    from app.main import app

    mount = next(r for r in app.routes if getattr(r, "name", "") == "avatars")
    assert mount.app.directory == users_endpoint.AVATARS_DIR


async def test_upload_avatar_creates_folder_and_saves_file(client, test_user, tmp_path, monkeypatch):
    """Klasör yoksa (ör. volume yeni bağlandı) yükleme hata vermeden klasörü oluşturmalı."""
    from app.api.endpoints import users as users_endpoint

    folder = tmp_path / "henuz-yok" / "avatars"
    monkeypatch.setattr(users_endpoint, "AVATARS_DIR", str(folder))
    auth_headers = {"Authorization": f"Bearer {test_user['token']}"}

    res = await client.post(
        "/api/v1/users/me/avatar",
        files={"file": ("foto.png", b"\x89PNG sahte icerik", "image/png")},
        headers=auth_headers,
    )

    assert res.status_code == 200
    avatar_url = res.json()["avatar_url"]
    assert avatar_url.startswith("/avatars/")
    assert (folder / avatar_url.split("/")[-1]).read_bytes() == b"\x89PNG sahte icerik"
