from typing import List, Union, Literal
from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    PROJECT_NAME: str = "ReceiptIQ"
    API_V1_STR: str = "/api/v1"
    ENVIRONMENT: str = "local"

    # JWT
    SECRET_KEY: str
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 8  # 8 days

    # PostgreSQL — Railway injects DATABASE_URL directly; individual vars used locally
    DATABASE_URL: str | None = None
    POSTGRES_SERVER: str = "localhost"
    POSTGRES_USER: str = "postgres"
    POSTGRES_PASSWORD: str = "postgres"
    POSTGRES_DB: str = "receiptiq"
    POSTGRES_PORT: str = "5432"

    # CORS — virgülle ayrılmış string ya da liste kabul eder
    BACKEND_CORS_ORIGINS: Union[str, List[str]] = "*"

    # === Faz 1: OCR & Storage ===
    # OCR_PROVIDER: "google_vision" | "tesseract"
    OCR_PROVIDER: Literal["google_vision", "tesseract"] = "tesseract"
    # Google Vision: GOOGLE_APPLICATION_CREDENTIALS env'den kullanılır
    # ya da burada bir path verilir
    GOOGLE_APPLICATION_CREDENTIALS: str | None = None
    # Tesseract dil paketleri (TR varsa: "tur+eng")
    TESSERACT_LANG: str = "tur+eng"

    # Storage — production'da Railway volume için /data/storage kullan
    # Railway dashboard: Volume → Mount Path: /data
    # Environment variable: STORAGE_DIR=/data/storage
    STORAGE_DIR: str = "/data/storage"
    MAX_UPLOAD_SIZE_MB: int = 10

    # === Faz 3: RAG + LLM Chat ===
    OPENAI_API_KEY: str | None = None

    # === Qdrant Cloud ===
    QDRANT_URL: str | None = None
    QDRANT_API_KEY: str | None = None

    # === Sign in with Apple ===
    # Apple token'ının "aud" (hedef kitle) değeri: iOS uygulamasının bundle ID'si.
    # Expo Go ile denemek için lokalde APPLE_BUNDLE_ID=host.exp.Exponent verilir.
    APPLE_BUNDLE_ID: str = "com.buraksayan.receiptiq"
    # Hesap silinirken Apple token'ını iptal etmek (Guideline 5.1.1(v)) için gerekli.
    # Üçü de tanımlı değilse iptal adımı atlanır (giriş yine çalışır).
    APPLE_TEAM_ID: str | None = None
    APPLE_KEY_ID: str | None = None
    # AuthKey_XXXX.p8 dosyasının tam içeriği (PEM). Railway'e `--stdin` ile verilir.
    APPLE_PRIVATE_KEY: str | None = None

    # === E-posta ===
    # Resend API anahtarı yoksa e-posta gönderimi sessizce atlanır
    RESEND_API_KEY: str | None = None
    # "Kimden" adresi: Resend'de doğrulanmış alan adındaki bir adres olmalı
    EMAIL_FROM: str = "ReceiptIQ <no-reply@receiptiqapp.com>"
    # Bildirilen asistan cevaplarının gideceği adres
    SUPPORT_EMAIL: str = "destek@receiptiqapp.com"

    @field_validator("BACKEND_CORS_ORIGINS", mode="before")
    @classmethod
    def assemble_cors_origins(cls, v):
        if isinstance(v, str):
            v = v.strip()
            if v == "*" or v == "":
                return ["*"]
            return [origin.strip() for origin in v.split(",") if origin.strip()]
        return v

    @property
    def SQLALCHEMY_DATABASE_URI(self) -> str:
        # Railway provides DATABASE_URL with postgresql:// scheme — convert to asyncpg
        if self.DATABASE_URL:
            url = self.DATABASE_URL
            if url.startswith("postgres://"):
                url = url.replace("postgres://", "postgresql+asyncpg://", 1)
            elif url.startswith("postgresql://"):
                url = url.replace("postgresql://", "postgresql+asyncpg://", 1)
            return url
        return (
            f"postgresql+asyncpg://{self.POSTGRES_USER}:{self.POSTGRES_PASSWORD}"
            f"@{self.POSTGRES_SERVER}:{self.POSTGRES_PORT}/{self.POSTGRES_DB}"
        )

    model_config = SettingsConfigDict(
        case_sensitive=True,
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


settings = Settings()
