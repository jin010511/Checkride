# Checkride

**An oral exam for your own notes.** Paste a page of study notes and Checkride writes one question
per note, asks it the way a flight instructor would, grades your answer on the ideas a complete
answer needs, and keeps an open list of what you still cannot explain.

Built for **Ryze Hacks 2026** — track: *AI in Education*. No account, no API key, no server: the whole
app is a static page that runs offline in the browser.

- **Demo:** https://raw.githack.com/jin010511/Checkride/66f312b/docs/index.html (one click past the
  host's "external content" notice), or open `docs/index.html` locally.
- **Code:** https://github.com/jin010511/Checkride (MIT)

## Why

Rereading feels like knowing. It is not: recall is what an exam asks for, and the cheapest way to
practise recall is to be asked a question you did not write. Two things get in the way:

1. **Making questions from your own notes is tedious**, so students fall back to highlighters and
   someone else's flashcards, which test someone else's syllabus.
2. **Generic AI tutors need an account, a key, a network, and a model that may invent the answer.**
   A student in a lecture hall with bad wifi and a two-year-old phone has none of that.

Checkride takes the ritual that aviation already trusts — the oral board, where an examiner asks you
to explain a system out loud and does not accept a restatement of the manual — and applies it to any
page of notes. It cannot invent facts, because every question and every reference answer comes from
your own sentences.

## What it does

| View | What a student gets |
| --- | --- |
| **Brief** | Paste notes, or load one of two samples (drone ground school, memory & learning). The page previews how many questions and of what kind before you start. |
| **Board** | One question at a time: the sentence type decides the question form (define / explain / apply / measure / recall). The cue never contains the answer. Answers can be typed, or spoken aloud and typed, and graded with Ctrl/⌘ + Enter. |
| **Verdict** | A score out of 100, Cleared / Marginal / Not cleared, the key terms you hit and missed as chips, a one-line reason, and the source sentence. Nothing is hidden behind a "great job". |
| **Log** | Every concept with its last score, review count, next due date and state; the last twelve answers; JSON export and import; reset. |
| **Readiness** | A gauge over the whole deck (untouched notes pull it down), and the **open discrepancies** list — never answered or under 45 — which is what must be closed before the next subject. |
| **Method** | The five rules the numbers come from, the exact formula, and what the tool cannot do. |

## How it works

No model, no network, no build step. Four small modules, each a plain function library:

```
notes ──► text.js ──► deck.js ──► items (question, cue, expected terms, source)
                                    │
answer ─────────────────────────────┴──► grade.js ──► score · verdict · hit/missed · notes
                                                          │
                                                          └──► schedule.js ──► concept state · due · readiness
                                                                                    │
                                                                              app.js ──► localStorage · views
```

**1. One note, one question.** Sentences are split on bullets, numbering and line breaks (not on the
dot in `0.5`). Each sentence is typed by the words it uses: `is/means/refers to` in the first clause →
*define*; `because/so/due to/leads to` → *explain*; `when/if` → *apply*; a number → *measure*;
anything else → *recall* (a fill-in with the two strongest terms blanked).

**2. What a complete answer needs.** From the answer half of the sentence, content words are taken:
stop words removed, endings folded (`increases` → `increas`, `세션에서` → `세션`), duplicates dropped.
Longer terms weigh slightly more. At most six are expected.

**3. Scoring.**

```
score = 100 × coverage^0.8 + shape adjustments
```

Coverage is the weighted share of the expected terms the answer contains; the exponent softens
partial credit so three of five ideas is a pass attempt and one is not. Cleared ≥ 70, Marginal
45–69, Not cleared < 45. A why-question answered with a mechanism gains 8 and answered without one
loses 8; a value question gains 10 for the value in the note (±5%) and loses 10 for a wrong one; an
answer three times longer than the note loses 6; "I don't know" caps at 15.

**4. Scheduling.** A small SM-2: cleared → tomorrow, then three days, then by ease (2.3); marginal
shortens the gap; failed returns tomorrow and lowers the ease. Readiness is the mean mastery over
every concept with a gentle decay for time.

This is string matching, not comprehension. A correct answer phrased differently can score low,
which is why the missed terms and the source sentence are always shown: the grader is a checklist
you are allowed to argue with.

## Accessibility

The same page, without a second code path:

- Every control is reachable by keyboard; Ctrl/⌘ + Enter grades, then advances.
- The verdict is an `aria-live="polite"` region and takes focus when it appears, so a screen reader
  reads the score and reason without hunting.
- **Aa readable** switches to a dyslexia-friendly typeface with looser spacing; **Contrast** raises
  contrast to pure black/white with thicker borders; **Text +** enlarges the whole page. All three
  persist between visits.
- `prefers-reduced-motion` disables every transition.
- No microphone permission: answering aloud and typing what you said works on any device, including
  a phone in a lecture hall.
- Labels on every field, a skip link, a visible focus ring, and no colour-only state (Cleared /
  Marginal / Not cleared are always words).

## Privacy

There is no `fetch`, no `XMLHttpRequest`, no iframe and no external asset in the app — a test enforces
it. Notes, scores and history live in `localStorage` under one key and can be exported as JSON. The
page states this on the Method tab, and the code is small enough to check.

## Run it

```shell
# any static server (a page opened as file:// works too, scripts are classic, not modules)
python3 -m http.server 8080
# open http://127.0.0.1:8080/
```

Single-file build for a host that serves only HTML:

```shell
python3 tools/build_single.py     # writes docs/index.html with CSS and JS inlined (69 KB)
```

## Tests

```shell
python3 -m pytest tests/ -q       # 38 tests
```

- `tests/test_engine.py` (28) runs the browser's own scripts through QuickJS: sentence splitting,
  stemming (English and Korean particles), key terms, question types, prompt leakage, determinism,
  grading (perfect, partial, wrong, empty, "I don't know", value questions, waffle), and scheduling.
- `tests/test_static.py` (10) checks the offline promise (no network calls, no external URLs), the
  dependency order, that every element the controller touches exists, the accessibility hooks, and
  that no secret-looking value is committed.

`tools/screenshots.py` drives the page in Chromium with Playwright and writes `screenshots/` when a
browser is installed; `tools/make_video.py` assembles the captioned demo from those stills with
ffmpeg.

## Limits

- It cannot tell whether a note is *true*; it checks that your answer covers that note.
- English and Korean both work, but tokenisation is whitespace and suffix based, not morphological.
- One deck at a time; no cloud sync (by design).
- No speech recognition — deliberate, for permissions and offline use.

## Layout

```
index.html            five views, no framework
styles.css            dark instrument panel + three accessibility switches
src/text.js           split, tokenise, stem, key terms
src/deck.js           sentence typing, question and expected-term generation
src/grade.js          coverage, shape adjustments, verdict
src/schedule.js       SM-2 lite, readiness, open discrepancies
src/app.js            views, session, localStorage, export/import
data/sample-decks.js  13 drone ground-school notes, 10 memory & learning notes
tests/                QuickJS engine tests + static checks
tools/                single-file build, Playwright screenshots, demo video
docs/                 user actions, single-file build output
```

## Sample data

Both sample decks are plain study notes written for this project; the drone notes are the kind of
ground-school summary a drone major keeps, and the psychology notes exist only to show the engine is
not tied to one subject. No textbook, course pack or third-party question bank is included.

MIT © 2026 JIN GYU KIM
