"""Build the public study PDF word index with Python and pypdf. No personal files."""
from pathlib import Path
import hashlib
from io import BytesIO
import sys
import json
import re
import unicodedata
from pypdf import PdfReader

ROOT = Path(__file__).resolve().parents[2] / "content"
BOOKS = ("eoppep/source-questions.pdf", "saek/first-semester-study-guide.pdf")


def terms(text):
    text = re.sub(r"https?://\S+|\S+@\S+", " ", text)
    text = re.sub(r"(?<=\w)-\s*\n\s*(?=\w)", "", text)
    text = unicodedata.normalize("NFD", text.casefold())
    text = "".join(c for c in text if not unicodedata.combining(c))
    return sorted(set(re.findall(r"[α-ωa-z]{3,}", text)))


def page_index(path):
    pages = []
    for number, page in enumerate(PdfReader(path).pages, 1):
        # Keep printed page numbers while omitting the cover and source lists.
        if path.name == "first-semester-study-guide.pdf" and not 2 <= number <= 128:
            pages.append("")
            continue
        lines = page.extract_text().splitlines()
        body = "\n".join(line.strip() for line in lines if line.strip() and
                        not line.strip().startswith(("©", "ΣΑΕΚ ΕΚΑΒ •", "Πηγές:", "Σελίδα ", "Ε.Ο.Π.Π.Ε.Π.", "ΔΙΑΣΩΣΤΗΣ – ΠΛΗΡΩΜΑ ΑΣΘΕΝΟΦΟΡΟΥ")))
        pages.append(" ".join(terms(body)))
    return pages


def handbook_index():
    """Read the official edition from standard input with --handbook < official-study-map.pdf."""
    data = sys.stdin.buffer.read(32 * 1024 * 1024 + 1)
    # Source: the ministry handbook linked from study-map.html. Never accept a personal PDF.
    digest = hashlib.sha256(data).hexdigest()
    if digest != "75879d1e4bbd652ece45b5a40261553bdd5dc05fbec99b12fd19eb85849f17f5":
        raise ValueError("Check pagination and edition before updating the index")
    result = {}
    for number, page in enumerate(PdfReader(BytesIO(data)).pages, 1):
        if not 7 <= number <= 199:
            continue
        lines = page.extract_text().splitlines()
        body = "\n".join(line.strip() for line in lines if line.strip() and
                         not line.strip().startswith(("ΕΚΠΑΙΔΕΥΤΙΚΟ ΕΓΧΕΙΡΙΔΙΟ", "ΔΙΑΣΤΩΣΤΗΣ/-ΤΡΙΑ", "ΔΙΑΣΩΣΤΗΣ/-ΤΡΙΑ")))
        words = terms(body)
        if words:
            result[number] = " ".join(words)
    return result


if __name__ == "__main__" and len(sys.argv) == 2 and sys.argv[1] == "--handbook":
    result = handbook_index()
    output = ROOT / "library/handbook-terms.json"
    output.write_bytes((json.dumps(result, ensure_ascii=False, indent=1) + "\n").encode())
    print(len(result), "searchable handbook pages")
elif __name__ == "__main__":
    result = [page_index(ROOT / book) for book in BOOKS]
    output = ROOT / "library/pdf-terms.json"
    output.write_bytes((json.dumps(result, ensure_ascii=False, indent=1) + "\n").encode())
    print([len(pages) for pages in result])
