import re
import unicodedata


def product_slug(barcode: str, name: str) -> str:
    """URL part for a product page, same as productSlug in packages/core: '8600043039788-keks-plazma-400g'."""
    s = name.lower().replace("đ", "dj")
    s = "".join(ch for ch in unicodedata.normalize("NFD", s) if not unicodedata.combining(ch))
    s = re.sub(r"[^a-z0-9]+", "-", s).strip("-")[:80].rstrip("-")
    return f"{barcode}-{s}" if s else barcode
