# Devpost submission — Ryze Hacks 2026

Copy each block into the matching field on Devpost. Fill the two placeholders (`⟨…⟩`) only after the
video is uploaded and the Ryze Submission ID is in hand.

- Track to select: **AI in Education**
- Track prizes to opt into: **Best AI in Education**, **Best Accessible Education**, **Best Design**
- Division: **Undergraduate (19–22)**, solo — automatic, no opt-in.

---

## Project name

**Checkride — an oral exam for your own notes**

## Elevator pitch

Paste a page of study notes and Checkride writes one question per note, asks it like a flight
instructor, and grades your answer on the ideas a complete answer needs — then keeps an open list of
what you still cannot explain. No account, no API key, works offline.

## Links

- **Code repository:** https://github.com/jin010511/Checkride (MIT)
- **Try it:** https://raw.githack.com/jin010511/Checkride/⟨COMMIT⟩/docs/index.html — the host shows an
  "external content" notice first; press **Open the page**. (Single file, `docs/index.html`, if you
  prefer to run it locally.)
- **Demo video:** ⟨YOUTUBE URL⟩

## Inspiration

Rereading feels like knowing, but an exam asks you to recall. The cheapest recall practice is being
asked a question you did not write — which is exactly what an aviation oral exam does. As a drone
major I sit through ground-school material full of definitions, mechanisms and limits, and the oral
check is the part that finds the gaps; the written quiz does not.

Two things stop students doing this with their own notes. Writing the questions is tedious, and the
AI tutors that could write them need an account, a key, a network and a model that might invent a
fact. So the tool I wanted was one that never invents anything: every question and every reference
answer is taken from a sentence the student already wrote.

## What it does

- **Brief.** Paste notes, or load one of two samples (drone ground school, or memory & learning).
  The page previews how many questions it will ask and of what kind.
- **Board.** One question at a time. The sentence decides the question form: *define* ("Define it.
  What is it and what does it do?"), *explain* ("Why does this happen? Name the mechanism"),
  *apply* ("What happens, and what does it lead to?"), *measure* ("Give the value"),
  *recall* (a fill-in with the two strongest terms blanked). The cue never contains the answer.
- **Verdict.** Score out of 100, Cleared / Marginal / Not cleared, the key terms you hit and missed
  as chips, a one-line reason, and the source sentence. The missed terms are the point: "you said
  the wing works harder, but you never said angle of attack".
- **Log and readiness.** Every concept keeps its last score, review count, next due date and state.
  Readiness is the mean over the whole deck, so untouched notes pull it down. **Open discrepancies**
  lists what is never answered or under 45 — the minimum-equipment list you close before the next
  subject.
- **Method.** The five rules, the exact formula and the limits, on a page a student (or a judge) can
  read in two minutes.

## How we built it

- **Text.** A dependency-free splitter (bullets, numbering, decimals), a tokeniser for Latin and
  Hangul, and a stemmer that folds English endings and Korean particles (`세션에서` → `세션`).
- **Deck.** Each sentence is typed by its own words, then split at the definition, causal or
  conditional marker: the *cue* is the subject, the effect or the condition; the *expected terms*
  come from the answer half; the original sentence is kept as the reference.
- **Grading.** Weighted coverage of the expected terms, curved with an exponent of 0.8, plus shape
  adjustments (a why-answer needs a mechanism word, a value answer needs the value, waffle is
  penalised, "I don't know" caps at 15). Every number is shown with its evidence.
- **Scheduling.** SM-2 lite per concept, readiness across the deck, and the open-discrepancy list.
- **UI.** Five views in one HTML file, classic scripts, no framework and no build step, so the page
  opens from a static host or a phone's file manager. localStorage holds the deck and log; JSON
  export/import moves them.
- **Accessibility.** Keyboard-only operation, a live region for the verdict that also takes focus,
  dyslexia-friendly type, high contrast and larger text switches, reduced-motion support, and no
  microphone permission (you answer aloud and type what you said).
- **Tests.** 28 engine tests run the browser's own JavaScript through QuickJS (question types,
  prompt leakage, grading edge cases, scheduling), and 10 static tests enforce the offline promise
  (no `fetch`, no external URL), the accessibility hooks and the absence of secrets.

## Challenges

- **A grader that is fair without being a model.** First version scored a correct answer "Marginal"
  because it expected the verb as well as the nouns. The fix was not a bigger term list but a stated
  curve plus always showing which terms were missed, so the student can see why.
- **Question forms that do not leak the answer.** "Define: density altitude" is a real question;
  showing the sentence would not be. Definitions had to be detected in the first clause only, or
  "voltage sags under load, so endurance is shorter" became a definition of "endurance".
- **Sentence-initial capitals.** "Because the wing…" scored as if no reason was given, because the
  mechanism check was case-sensitive. A test caught it; the fix is one `toLowerCase()` and a new
  test for the capitalised case.
- **Korean.** Particles have to come off before matching or `양력을` never matches `양력`. A small
  suffix list was enough for study notes, and the Method page says plainly that it is not
  morphological analysis.

## Accomplishments

- The whole product is one static page: no account, no key, no network, and a test that fails if
  anyone adds one.
- The grader is explainable line by line; there is no confident-sounding black box, which matters
  for a study tool a student is supposed to trust.
- It works on a phone, offline, with the accessibility switches a dyslexic or low-vision student
  needs — the same code path, not a separate "accessible" page.
- 38 tests, including determinism (the same notes always produce the same board).

## What we learned

- Retrieval practice is only useful when the question is specific enough to be answerable and not so
  specific that it gives the answer away; the sentence-type rules are a cheap way to get that right.
- Honest scoring beats generous scoring: showing the missed terms teaches more than a high number.
- Accessibility is mostly a constraint on the design (focus, state as words, no colour-only meaning)
  rather than an extra feature.

## What's next

- Import from a PDF or a photo of a handout, on-device.
- A shared deck a class can study from, with the same local-only storage.
- Better Korean tokenisation (a small morphological dictionary) and synonyms for matching.
- A spoken mode with the browser's own speech recognition, off by default.

## Built with

`HTML` · `CSS` · `JavaScript (ES5, classic scripts)` · `localStorage` · `Python` (build and tools) ·
`QuickJS` (tests) · `pytest` · `Playwright` + `ffmpeg` (screenshots and demo video). No framework, no
package dependencies in the app itself.

## How AI was used

An AI coding assistant was used while building: drafting parts of the engine and the tests, and
reviewing the accessibility hooks. Every rule in the product — the sentence types, the expected
terms, the scoring formula, the schedule — is written in the repository and on the Method page, and I
can explain each one. **The app itself contains no AI model and makes no network call**: the "AI" in
this submission is the part that turns notes into questions and grades answers, and it does that with
deterministic text processing so it cannot invent a fact.

## Submission ID

Ryze Submission ID: ⟨RYZE-XXXXXX⟩
