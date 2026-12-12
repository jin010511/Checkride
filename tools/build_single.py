"""Inline the app into one file: docs/index.html.

GitHub Pages serves that path, and a single file also opens from a phone's file
manager, which matters for a judge who only wants to click. Run from the project root:

    python3 tools/build_single.py
"""
from __future__ import annotations

import re
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / "docs"


def main() -> None:
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    css = (ROOT / "styles.css").read_text(encoding="utf-8")

    html = html.replace(
        '<link rel="stylesheet" href="styles.css" />',
        "<style>\n" + css + "\n</style>",
    )

    def inline(match: re.Match) -> str:
        rel = match.group(1)
        code = (ROOT / rel).read_text(encoding="utf-8")
        return "<script>\n" + code + "\n</script>"

    html = re.sub(r'<script src="([^"]+)"></script>', inline, html)
    assert '<script src=' not in html, "a script tag was left un-inlined"

    DOCS.mkdir(exist_ok=True)
    (DOCS / "index.html").write_text(html, encoding="utf-8")
    shutil.copyfile(ROOT / "favicon.svg", DOCS / "favicon.svg")
    (DOCS / ".nojekyll").write_text("", encoding="utf-8")
    size = (DOCS / "index.html").stat().st_size / 1024
    print(f"wrote docs/index.html ({size:.0f} KB, no external requests)")


if __name__ == "__main__":
    main()
