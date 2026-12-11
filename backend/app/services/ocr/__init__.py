"""
OCR provider factory.

Kullanım:
    from app.services.ocr import get_ocr_provider
    provider = get_ocr_provider()
    result = provider.extract_text("/path/to/image.jpg")
"""

from __future__ import annotations
import logging
from functools import lru_cache
from typing import Callable

from app.core.config import settings
from app.services.ocr.base import OCRProvider, OCRResult, OCRError

log = logging.getLogger("ocr")


class FallbackOCRProvider(OCRProvider):
    """
    Ana motor hata verirse aynı görsel için yedek motoru dener.

    Neden: Google Vision faturalandırma/kota/ağ sorunlarıyla bir anda kapanabiliyor
    (deneme süresi bitince bir kez oldu). Böyle durumlarda tarama tamamen durmasın;
    daha düşük doğrulukla da olsa Tesseract ile devam etsin.
    Yedek motor hiç kurulamazsa (örn. Tesseract sistemde yok) ana hata aynen yükselir.
    """

    def __init__(self, primary: OCRProvider, make_fallback: Callable[[], OCRProvider]):
        self.primary = primary
        self._make_fallback = make_fallback
        self.name = primary.name

    def extract_text(self, image_path: str) -> OCRResult:
        try:
            result = self.primary.extract_text(image_path)
            result.provider = self.primary.name
            return result
        except OCRError as primary_error:
            log.warning(
                "OCR ana motor (%s) başarısız, yedeğe geçiliyor: %s",
                self.primary.name,
                primary_error,
            )
            try:
                fallback = self._make_fallback()
                result = fallback.extract_text(image_path)
            except OCRError as fallback_error:
                log.error("OCR yedek motor da başarısız: %s", fallback_error)
                # Asıl sorun ana motorda; kök nedeni onunla bildir.
                raise primary_error from fallback_error
            result.provider = fallback.name
            return result


def _make_tesseract() -> OCRProvider:
    from app.services.ocr.tesseract_provider import TesseractProvider
    return TesseractProvider()


@lru_cache(maxsize=1)
def get_ocr_provider() -> OCRProvider:
    """Config'e göre tek bir OCR provider örneği üretir ve cache'ler."""
    name = settings.OCR_PROVIDER

    if name == "google_vision":
        from app.services.ocr.google_vision_provider import GoogleVisionProvider
        # Google ana, Tesseract yedek.
        return FallbackOCRProvider(GoogleVisionProvider(), _make_tesseract)

    if name == "tesseract":
        return _make_tesseract()

    raise ValueError(
        f"Bilinmeyen OCR_PROVIDER: {name!r}. "
        "Geçerli değerler: 'tesseract', 'google_vision'."
    )


__all__ = [
    "get_ocr_provider",
    "FallbackOCRProvider",
    "OCRProvider",
    "OCRResult",
    "OCRError",
]
