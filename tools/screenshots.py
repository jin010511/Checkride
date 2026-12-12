"""Drive the page in Chromium and save the screenshots used by the README and the video.

    python3 tools/screenshots.py

Needs Playwright with a browser installed (`python3 -m playwright install chromium`).
It starts a local static server, clicks through the sample deck the way a visitor would,
records console errors, and refuses to finish if the page logs one.
"""
from __future__ import annotations

import contextlib
import http.server
import socket
import socketserver
import sys
import threading
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "screenshots"


def free_port() -> int:
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        return int(sock.getsockname()[1])


@contextlib.contextmanager
def serve():
    port = free_port()
    handler = lambda *a, **kw: http.server.SimpleHTTPRequestHandler(*a, directory=str(ROOT), **kw)
    with socketserver.TCPServer(("127.0.0.1", port), handler) as httpd:
        thread = threading.Thread(target=httpd.serve_forever, daemon=True)
        thread.start()
        try:
            yield f"http://127.0.0.1:{port}/"
        finally:
            httpd.shutdown()


def main() -> int:
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        print("playwright is not installed: pip install playwright", file=sys.stderr)
        return 1

    OUT.mkdir(exist_ok=True)
    errors: list[str] = []
    try:
        with serve() as base, sync_playwright() as p:
            try:
                browser = p.chromium.launch()
            except Exception as exc:  # no browser binary
                print(f"no browser for Playwright: {exc}\nrun: python3 -m playwright install chromium", file=sys.stderr)
                return 1
            page = browser.new_page(viewport={"width": 1920, "height": 945})
            page.on("console", lambda m: m.type == "error" and errors.append(m.text))
            page.on("pageerror", lambda e: errors.append(str(e)))

            page.goto(base, wait_until="networkidle")
            page.screenshot(path=OUT / "01-brief.png")

            page.click("[data-sample=drone]")
            page.wait_for_selector("#qcue")

            def answer(text: str) -> None:
                page.fill("#answer", text)
                page.click("#submit")
                page.wait_for_selector("#verdict:not([hidden])")

            answer("Lift is the upward force a wing produces when air moves faster over the curved "
                   "upper surface, so the pressure above the wing drops below the pressure below it.")
            page.screenshot(path=OUT / "02-cleared.png")

            page.click("#next")
            answer("Because the wing must hold the same weight as it slows down.")
            page.screenshot(path=OUT / "03-marginal.png")

            page.click("#next")
            answer("A stall happens when the angle of attack passes the critical angle and the wing "
                   "cannot produce enough lift.")
            page.click("#next")
            answer("Density altitude is the altitude the aircraft feels on a standard day; it rises "
                   "with temperature or humidity.")

            page.click(".navbtn[data-view=log]")
            page.wait_for_selector("#conceptTable tbody tr")
            page.screenshot(path=OUT / "04-log.png", full_page=False)

            page.click(".navbtn[data-view=method]")
            page.wait_for_selector("text=One note, one question")
            page.screenshot(path=OUT / "05-method.png")

            # The three reading switches must change the document, not just their own label.
            page.click("#t-font")
            page.click("#t-contrast")
            state = page.evaluate("document.documentElement.dataset.font + '/' + document.documentElement.dataset.contrast")
            assert state == "readable/high", state
            page.click("#t-font")
            page.click("#t-contrast")

            browser.close()
    except AssertionError as exc:
        print(f"page state check failed: {exc}", file=sys.stderr)
        return 1
    except Exception as exc:
        print(f"failed: {exc}", file=sys.stderr)
        return 1

    if errors:
        print("console errors:\n  " + "\n  ".join(errors), file=sys.stderr)
        return 1
    print(f"wrote 5 screenshots to {OUT.relative_to(ROOT)}/ (no console errors)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
