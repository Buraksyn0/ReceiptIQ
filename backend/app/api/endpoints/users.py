import asyncio
import logging
import os
import uuid
from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import delete

from app.services import vector_store
from app.api import deps
from app.core import security
from app.core.config import settings
from app.models.user import User
from app.models.receipt import Receipt
from app.models.budget import Budget
from app.schemas.user import User as UserSchema, UserUpdate
from app.services import apple_auth, data_cleanup
from app.services.storage import avatars_dir

log = logging.getLogger(__name__)

AVATARS_DIR = avatars_dir()

router = APIRouter()


def _avatar_path(avatar_url: str | None) -> str | None:
    """Veritabanındaki avatar_url'den diskteki dosya yolunu çıkarır (yoksa None)."""
    if not avatar_url:
        return None
    return os.path.join(AVATARS_DIR, os.path.basename(avatar_url))


@router.get("/me", response_model=UserSchema)
async def read_user_me(
    current_user: User = Depends(deps.get_current_user),
) -> User:
    """Giriş yapmış kullanıcının kendi bilgilerini döner."""
    return current_user


@router.patch("/me", response_model=UserSchema)
async def update_user_me(
    *,
    user_in: UserUpdate,
    db: AsyncSession = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_user),
) -> User:
    """Profil güncelleme — yalnızca gönderilen alanlar değişir."""
    update_data = user_in.model_dump(exclude_unset=True)

    if "password" in update_data:
        password = update_data.pop("password")
        if password:
            current_user.hashed_password = security.get_password_hash(password)

    for field, value in update_data.items():
        setattr(current_user, field, value)

    # İzin geri çekildiyse arama için tutulan kopyalar da silinir
    if update_data.get("ai_consent") is False:
        await asyncio.to_thread(vector_store.delete_user_receipts, current_user.id)

    db.add(current_user)
    await db.commit()
    await db.refresh(current_user)
    return current_user


@router.post("/me/avatar", response_model=UserSchema)
async def upload_avatar(
    file: UploadFile = File(...),
    db: AsyncSession = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_user),
) -> User:
    """Profil fotoğrafı yükleme — eski fotoğraf silinir, yeni kaydedilir."""
    # Sadece resim dosyalarına izin ver
    allowed = {"image/jpeg", "image/png", "image/webp"}
    if file.content_type not in allowed:
        raise HTTPException(status_code=400, detail="Sadece JPEG, PNG veya WebP yüklenebilir.")

    # Eski avatar'ı sil
    if current_user.avatar_url:
        old_filename = current_user.avatar_url.split("/avatars/")[-1]
        old_path = os.path.join(AVATARS_DIR, old_filename)
        if os.path.exists(old_path):
            os.remove(old_path)

    # Yeni dosyayı kaydet
    ext = file.filename.rsplit(".", 1)[-1] if "." in file.filename else "jpg"
    filename = f"{uuid.uuid4()}.{ext}"
    os.makedirs(AVATARS_DIR, exist_ok=True)
    file_path = os.path.join(AVATARS_DIR, filename)
    content = await file.read()
    with open(file_path, "wb") as f:
        f.write(content)

    # URL'yi DB'ye kaydet
    avatar_url = f"/avatars/{filename}"
    current_user.avatar_url = avatar_url
    db.add(current_user)
    await db.commit()
    await db.refresh(current_user)
    return current_user


@router.delete("/me", status_code=status.HTTP_204_NO_CONTENT)
async def delete_user_me(
    db: AsyncSession = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_user),
) -> None:
    """
    Hesap silme. Apple ile giriş yapan kullanıcının Apple erişimi iptal edilir
    (App Store Guideline 5.1.1(v)); fiş vektörleri, yüklenmiş dosyalar ve profil
    fotoğrafı silinir; sonra fişler, bütçeler ve en son kullanıcı kaydı silinir.
    """
    if current_user.apple_refresh_token:
        revoked = await apple_auth.revoke_refresh_token(current_user.apple_refresh_token)
        if not revoked:
            # Kullanıcının silme hakkını Apple'a ulaşılamadı diye engellemeyiz; log'a düşeriz
            log.error("Apple token iptal edilemedi (kullanıcı %s), hesap yine de siliniyor", current_user.id)
    # Dış kaynaklar (Qdrant vektörleri, diskteki dosyalar, profil fotoğrafı) veritabanından ÖNCE silinir
    await data_cleanup.purge_user_data(current_user.id, _avatar_path(current_user.avatar_url))
    await db.execute(delete(Receipt).where(Receipt.user_id == current_user.id))
    await db.execute(delete(Budget).where(Budget.user_id == current_user.id))
    await db.delete(current_user)
    await db.commit()
    return None


@router.post("/me/push-token", status_code=status.HTTP_204_NO_CONTENT)
async def save_push_token(
    token_data: dict,
    db: AsyncSession = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_user),
) -> None:
    """Expo push token'ı kullanıcıya kaydet."""
    token = token_data.get("push_token", "").strip()
    if token:
        current_user.push_token = token
        db.add(current_user)
        await db.commit()
    return None


@router.delete("/me/push-token", status_code=status.HTTP_204_NO_CONTENT)
async def delete_push_token(
    db: AsyncSession = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_user),
) -> None:
    """Bildirimleri kapat: token silinince sunucu bu kullanıcıya hiç push göndermez
    (send_push ve zamanlayıcı token'ı olmayanı atlar). Kapalıyken tekrar silmek sorun değildir."""
    if current_user.push_token is not None:
        current_user.push_token = None
        db.add(current_user)
        await db.commit()
    return None
