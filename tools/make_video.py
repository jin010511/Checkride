"""Assemble the captioned demo video from the screenshots.

    python3 tools/screenshots.py      # writes screenshots/*.png (needs a browser)
    python3 tools/make_video.py       # writes checkride-demo.mp4 (1920x1080, silent)

The video is silent on purpose: the captions carry the argument, so it can be uploaded
and watched anywhere, and a narrator can be added later without re-recording the screen.
Frames are piped straight into ffmpeg, so no PNG sequence is left on disk.
"""
from __future__ import annotations

import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
SHOTS = ROOT / "screenshots"
OUT = ROOT / "checkride-demo.mp4"

W, H = 1920, 1080
FPS = 24
BG = (10, 16, 24)
INK = (233, 239, 247)
MUTED = (147, 167, 189)
AMBER = (255, 182, 72)
TEAL = (90, 214, 196)
BAND_H = 152

FONT_DIR = Path("/usr/local/lib/python3.12/site-packages/matplotlib/mpl-data/fonts/ttf")
FONT_BOLD = FONT_DIR / "DejaVuSans-Bold.ttf"
FONT_REG = FONT_DIR / "DejaVuSans.ttf"


def font(path: Path, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(str(path), size)


def wrap(draw: ImageDraw.ImageDraw, text: str, fnt, width: int) -> list[str]:
    words, lines, line = text.split(), [], ""
    for word in words:
        trial = (line + " " + word).strip()
        if draw.textlength(trial, font=fnt) <= width:
            line = trial
        else:
            lines.append(line)
            line = word
    if line:
        lines.append(line)
    return lines


def slide_shot(shot: Path, kicker: str, caption: str) -> Image.Image:
    """A screenshot on the dark canvas with a caption band underneath."""
    img = Image.new("RGB", (W, H), BG)
    shot_img = Image.open(shot).convert("RGB")
    shot_img = shot_img.resize((W, int(shot_img.height * W / shot_img.width)), Image.LANCZOS)
    shot_img = shot_img.crop((0, 0, W, min(shot_img.height, H - BAND_H)))
    img.paste(shot_img, (0, 0))

    draw = ImageDraw.Draw(img)
    draw.rectangle([0, H - BAND_H, W, H], fill=(8, 13, 20))
    draw.rectangle([0, H - BAND_H, W, H - BAND_H + 3], fill=(34, 50, 71))
    draw.rectangle([80, H - BAND_H + 38, 86, H - 34], fill=AMBER)

    f_kick = font(FONT_BOLD, 21)
    draw.text((112, H - BAND_H + 22), kicker.upper(), font=f_kick, fill=TEAL)

    # One line if it fits, otherwise two shorter lines — never a line cut by the frame.
    room = W - 240
    lines, size = [caption], 34
    while size >= 26:
        f_cap = font(FONT_REG, size)
        lines = wrap(draw, caption, f_cap, room)
        if len(lines) <= 2 and (len(lines) == 1 or max(draw.textlength(l, font=f_cap) for l in lines) <= room):
            break
        size -= 2
    f_cap = font(FONT_REG, size)
    y = H - BAND_H + 58
    for line in lines:
        draw.text((112, y), line, font=f_cap, fill=INK)
        y += size + 10
    return img


def card(title: str, subtitle: str, foot: str, accent: tuple[int, int, int] = AMBER) -> Image.Image:
    img = Image.new("RGB", (W, H), BG)
    draw = ImageDraw.Draw(img)
    draw.rectangle([0, 0, 14, H], fill=accent)
    f_title = font(FONT_BOLD, 118)
    f_sub = font(FONT_REG, 44)
    f_foot = font(FONT_REG, 30)
    draw.text((150, 360), title, font=f_title, fill=INK)
    y = 520
    for line in wrap(draw, subtitle, f_sub, 1500):
        draw.text((154, y), line, font=f_sub, fill=(199, 212, 227))
        y += 60
    for i, line in enumerate(wrap(draw, foot, f_foot, 1500)):
        draw.text((154, H - 200 + i * 42), line, font=f_foot, fill=MUTED)
    return img


def zoom(frame: Image.Image, t: float, amount: float = 0.045) -> Image.Image:
    """Slow push-in, so a still reads as footage rather than a slide."""
    scale = 1 + amount * t
    big = frame.resize((int(W * scale), int(H * scale)), Image.BILINEAR)
    left = (big.width - W) // 2
    top = (big.height - H) // 2
    return big.crop((left, top, left + W, top + H))


def fade(frame: Image.Image, amount: float) -> Image.Image:
    if amount >= 1:
        return frame
    return Image.blend(Image.new("RGB", (W, H), (0, 0, 0)), frame, max(0.0, amount))


def build() -> list[tuple[Image.Image, float, bool]]:
    """(image, seconds, animate) for each scene."""
    needed = {
        "01-brief.png": None, "02-cleared.png": None, "03-marginal.png": None,
        "04-log.png": None, "05-method.png": None,
    }
    missing = [name for name in needed if not (SHOTS / name).is_file()]
    if missing:
        raise SystemExit(f"missing screenshots: {', '.join(missing)} (run tools/screenshots.py)")

    shots = {name: SHOTS / name for name in needed}
    scenes = [
        (card(
            "CHECKRIDE",
            "An oral exam for your own notes. Paste a page; it asks one question per note and grades "
            "the answer on the ideas a complete answer needs.",
            "Ryze Hacks 2026  \u00b7  AI in Education  \u00b7  38 tests  \u00b7  no account, no API key",
         ), 6.5, False),
        (slide_shot(shots["01-brief.png"], "1 \u00b7 brief",
                    "Paste a page of notes. One sentence becomes one question."), 12.0, True),
        (slide_shot(shots["02-cleared.png"], "2 \u00b7 the board",
                    "It asks the question an examiner would \u2014 and grades the answer, not the effort."),
         13.0, True),
        (slide_shot(shots["03-marginal.png"], "3 \u00b7 the verdict",
                    "A close answer shows what is missing \u2014 attack, larger, angle \u2014 not a round-up."), 14.0, True),
        (slide_shot(shots["04-log.png"], "4 \u00b7 the log",
                    "What you have not cleared stays open until you actually clear it."), 13.0, True),
        (slide_shot(shots["05-method.png"], "5 \u00b7 method",
                    "The grader is arithmetic you can read: no model, no network, nothing uploaded."),
         13.0, True),
        (card(
            "Same page, everyone",
            "Keyboard-only operation, a live region for the verdict, dyslexia-friendly type, high "
            "contrast and larger text \u2014 on the same code path, on a phone, offline.",
            "github.com/jin010511/Checkride  \u00b7  MIT  \u00b7  built for Ryze Hacks 2026",
            accent=TEAL,
         ), 8.0, False),
    ]
    return scenes


def main() -> int:
    scenes = build()
    total = sum(s for _, s, _ in scenes)
    print(f"{len(scenes)} scenes, {total:.0f}s at {FPS} fps")

    cmd = [
        "ffmpeg", "-y", "-loglevel", "error",
        "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
        "-an", "-c:v", "libx264", "-preset", "medium", "-crf", "20",
        "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(OUT),
    ]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    assert proc.stdin is not None

    index = 0
    for image, seconds, animate in scenes:
        frames = max(1, int(round(seconds * FPS)))
        for n in range(frames):
            t = n / max(1, frames - 1)
            frame = zoom(image, t) if animate else image
            if index < FPS:
                frame = fade(frame, index / FPS)
            proc.stdin.write(frame.tobytes())
            index += 1
    proc.stdin.close()
    code = proc.wait()
    if code:
        print("ffmpeg failed", file=sys.stderr)
        return code
    print(f"wrote {OUT.relative_to(ROOT)} ({OUT.stat().st_size / 1e6:.1f} MB, {index / FPS:.0f}s)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
