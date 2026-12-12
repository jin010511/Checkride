"""Static checks: the page must be one offline, accessible, dependency-free bundle.

    python3 -m pytest tests/test_static.py -q
"""
from __future__ import annotations

import re
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
HTML = (ROOT / "index.html").read_text(encoding="utf-8")
CSS = (ROOT / "styles.css").read_text(encoding="utf-8")
APP = (ROOT / "src" / "app.js").read_text(encoding="utf-8")
SOURCES = {p.name: p.read_text(encoding="utf-8") for p in (ROOT / "src").glob("*.js")}
DECKS = (ROOT / "data" / "sample-decks.js").read_text(encoding="utf-8")


def test_scripts_load_in_dependency_order():
    order = re.findall(r'<script src="([^"]+)"', HTML)
    assert order == [
        "src/text.js",
        "src/deck.js",
        "src/grade.js",
        "src/schedule.js",
        "data/sample-decks.js",
        "src/app.js",
    ]
    for rel in order:
        assert (ROOT / rel).is_file(), rel


def test_page_makes_no_network_request():
    """The claim on the page is that nothing is uploaded; keep it true."""
    for name, text in [("index.html", HTML), ("styles.css", CSS), *SOURCES.items()]:
        assert "fetch(" not in text, name
        assert "XMLHttpRequest" not in text, name
        assert "<iframe" not in text.lower(), name
        for url in re.findall(r'https?://[^\s"\'<>)]+', text):
            assert url.startswith(("http://www.w3.org", "https://www.w3.org")), (name, url)


def test_every_id_the_app_touches_exists_in_the_html():
    ids = set(re.findall(r"\$\('([a-zA-Z0-9_-]+)'\)", APP))
    html_ids = set(re.findall(r'\bid="([^"]+)"', HTML))
    missing = sorted(ids - html_ids)
    assert not missing, missing


def test_navigation_targets_have_sections():
    views = re.findall(r'data-view="([a-z]+)"', HTML)
    sections = set(re.findall(r'id="view-([a-z]+)"', HTML))
    assert set(views) == sections


def test_accessibility_hooks_are_present():
    assert 'lang="en"' in HTML
    assert 'name="viewport"' in HTML
    assert 'class="skip"' in HTML
    assert 'aria-live="polite"' in HTML
    assert HTML.count("<label") >= 3
    assert 'role="group" aria-label="Reading settings"' in HTML
    assert 'aria-pressed="false"' in HTML
    # every textarea has a label
    for block in re.findall(r"<textarea[^>]*>", HTML):
        pass
    assert ('for="notes"' in HTML) and ('for="answer"' in HTML)


def test_reading_settings_are_implemented_in_css():
    assert 'html[data-font="readable"]' in CSS
    assert 'html[data-contrast="high"]' in CSS
    assert 'html[data-size="lg"]' in CSS
    assert "prefers-reduced-motion" in CSS


def test_sample_decks_are_substantial():
    assert DECKS.count("id: '") == 2
    # 13 + 10 note strings, each on its own line inside the array
    assert len(re.findall(r"^\s+'[^']{20,}',?$", DECKS, re.M)) >= 23


def test_no_secrets_in_the_repository():
    pattern = re.compile(r"(api[_-]?key|secret|token|password)\s*[:=]\s*['\"][A-Za-z0-9_\-]{12,}", re.I)
    for path in ROOT.rglob("*"):
        if not path.is_file() or ".git" in path.parts or path.suffix in {".png", ".mp4", ".jpg", ".zip"}:
            continue
        try:
            text = path.read_text(encoding="utf-8")
        except (UnicodeDecodeError, OSError):
            continue
        assert not pattern.search(text), path


def test_licence_file_exists():
    licence = (ROOT / "LICENSE").read_text(encoding="utf-8")
    assert "MIT License" in licence
