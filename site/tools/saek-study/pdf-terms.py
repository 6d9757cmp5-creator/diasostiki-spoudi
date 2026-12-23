"""Build the public study PDF word index with Python and pypdf. No personal files."""
from pathlib import Path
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


if __name__ == "__main__":
    result = [page_index(ROOT / book) for book in BOOKS]
    output = ROOT / "library/pdf-terms.json"
    output.write_bytes((json.dumps(result, ensure_ascii=False, indent=1) + "\n").encode())
    print([len(pages) for pages in result])
