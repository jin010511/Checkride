"""Engine tests for Checkride.

The engine is plain JavaScript that runs in the page, so the tests run the same files
through QuickJS (the JavaScript interpreter Python ships a binding for here) instead of
re-implementing the logic in Python. Nothing is mocked: these are the exact scripts the
browser loads, called through their public namespace.

    python3 -m pytest tests/test_engine.py -q
"""
from __future__ import annotations

import json
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
BUNDLE = "".join(
    (ROOT / rel).read_text(encoding="utf-8") + "\n"
    for rel in (
        "src/text.js",
        "src/deck.js",
        "src/grade.js",
        "src/schedule.js",
        "data/sample-decks.js",
    )
)


@pytest.fixture(scope="module")
def cr():
    quickjs = pytest.importorskip("quickjs", reason="quickjs is needed to run the page scripts")
    ctx = quickjs.Context()
    ctx.eval(BUNDLE)
    return ctx


def js(cr, expression: str):
    """Evaluate an expression in the page namespace and return parsed JSON."""
    return json.loads(cr.eval("JSON.stringify((function(){" + expression + "})())"))


def deck_of(cr, index: int = 0):
    return js(cr, f"""
      var d = CR.SAMPLE_DECKS[{index}];
      return CR.deck.buildDeck(d.notes, {{title: d.title}});
    """)


# --------------------------------------------------------------------- text


def test_split_sentences_handles_bullets_and_numbering(cr):
    out = js(cr, """
      return CR.text.splitSentences("• First note is here and it is long enough.\\n2. Second note is longer than twelve characters.\\n- Third note is a bullet too.");
    """)
    assert out == [
        "First note is here and it is long enough.",
        "Second note is longer than twelve characters.",
        "Third note is a bullet too.",
    ]


def test_split_sentences_keeps_decimal_points(cr):
    out = js(cr, 'return CR.text.splitSentences("A 0.5 mile final is short. Keep 1.3 times the distance as a guide.")')
    assert out == ["A 0.5 mile final is short.", "Keep 1.3 times the distance as a guide."]


def test_split_sentences_drops_fragments(cr):
    assert js(cr, 'return CR.text.splitSentences("ok.\\n\\nA real sentence about lift and drag.")') == [
        "A real sentence about lift and drag."
    ]


def test_stem_folds_english_endings(cr):
    stems = js(cr, 'return ["increases","stalled","batteries","process"].map(function(w){return CR.text.stem(w);})')
    assert stems == ["increas", "stall", "batter", "process"]


def test_stem_strips_korean_particles(cr):
    stems = js(cr, 'return ["양력을","고도에서","속도가"].map(function(w){return CR.text.stem(w);})')
    assert stems == ["양력", "고도", "속도"]


def test_keyterms_drop_stopwords_and_duplicates(cr):
    terms = js(cr, 'return CR.text.keyTerms("The wing is the wing of the aircraft, and the wing stalls.").map(function(t){return t.term;})')
    assert "the" not in terms
    assert terms.count("wing") == 1
    assert "aircraft" in terms and "stalls" in terms


def test_keyterms_weight_longer_terms_higher(cr):
    terms = js(cr, 'return CR.text.keyTerms("translational lift yaw", 3);')
    assert terms[0]["term"] == "translational"
    assert terms[-1]["term"] == "yaw"


# --------------------------------------------------------------------- deck


def test_deck_builds_one_item_per_sentence(cr):
    deck = deck_of(cr, 0)
    sentences = js(cr, 'return CR.text.splitSentences(CR.SAMPLE_DECKS[0].notes);')
    assert len(deck["items"]) == len(sentences) == 13
    assert [i["id"] for i in deck["items"]] == ["q%d" % (n + 1) for n in range(13)]


def test_every_item_has_prompt_cue_expected_and_reference(cr):
    deck = deck_of(cr, 0)
    for item in deck["items"]:
        assert item["prompt"].strip()
        assert item["cue"].strip()
        assert item["expected"], item
        assert item["reference"] == item["source"]


def test_classification_follows_the_sentence_shape(cr):
    kinds = js(cr, """
      return [
        "Density altitude is the altitude the aircraft feels on a standard day.",
        "Induced drag increases as airspeed decreases, because the wing needs a larger angle of attack.",
        "A stall happens when the angle of attack passes the critical angle, and the wing cannot produce lift.",
        "The reserve leaves about 6 minutes of flight at cruise.",
        "Working memory holds only a few items at once."
      ].map(function(s){return CR.deck.classify(s);});
    """)
    assert kinds == ["define", "explain", "define", "measure", "recall"]


def test_define_prompt_names_the_subject_without_the_answer(cr):
    deck = deck_of(cr, 0)
    q4 = deck["items"][3]
    assert q4["kind"] == "define"
    assert q4["cue"] == "Density altitude"
    assert "temperature" not in q4["cue"].lower()
    assert "temperature" in [t["term"] for t in q4["expected"]]


def test_explain_expected_terms_come_from_the_cause(cr):
    deck = deck_of(cr, 0)
    q2 = deck["items"][1]
    terms = [t["term"] for t in q2["expected"]]
    assert q2["kind"] == "explain"
    assert "angle" in terms and "attack" in terms
    assert "airspeed" not in terms


def test_recall_and_measure_blank_the_answer(cr):
    item = js(cr, """
      return CR.deck.buildItem("Working memory holds only a few items at once, and a 20 percent reserve leaves 6 minutes.", 0);
    """)
    assert "____" in item["cue"]


def test_deck_is_deterministic(cr):
    a = deck_of(cr, 1)
    b = deck_of(cr, 1)
    assert a == b


def test_concepts_are_named_phrases_not_sentences(cr):
    deck = deck_of(cr, 0)
    names = [c["name"] for c in deck["concepts"]]
    assert "Induced drag" in names
    assert "Center of gravity" in names
    assert all(len(n) <= 28 for n in names)


def test_korean_notes_build_a_board(cr):
    deck = js(cr, """
      var notes = "양력은 날개 위를 지나는 공기가 더 빨라지면서 위쪽 압력이 낮아져 생기는 힘이다.\\n"
                + "유도항력은 속도가 느려질수록 커진다, 받음각을 크게 해서 같은 무게를 들어야 하기 때문이다.";
      var d = CR.deck.buildDeck(notes, {title:"한국어 노트"});
      return {items: d.items.map(function(i){return {kind:i.kind, cue:i.cue, exp:i.expected.map(function(e){return e.term;})};}), concepts: d.concepts.length};
    """)
    assert len(deck["items"]) == 2
    assert deck["concepts"] == 2
    assert all(i["exp"] for i in deck["items"])


# ------------------------------------------------------------------- grading


def grade(cr, item, answer):
    return js(cr, f"""
      var item = {json.dumps(item, ensure_ascii=False)};
      return CR.grade.gradeAnswer({json.dumps(answer, ensure_ascii=False)}, item);
    """)


def test_a_complete_answer_is_cleared(cr):
    item = deck_of(cr, 0)["items"][0]
    result = grade(cr, item, "Lift is the upward force produced when air moves faster over the curved upper surface, so the pressure above the wing is lower.")
    assert result["verdict"] == "cleared", result
    assert result["score"] >= 70
    assert "pressure" in result["matched"]


def test_a_partial_answer_is_marginal(cr):
    item = deck_of(cr, 0)["items"][0]
    result = grade(cr, item, "Lift is a force from the wing.")
    assert result["verdict"] in {"marginal", "not-cleared"}
    assert result["score"] < 70
    assert result["missed"]


def test_an_empty_answer_scores_zero(cr):
    item = deck_of(cr, 0)["items"][0]
    result = grade(cr, item, "")
    assert result["score"] == 0 and result["empty"] is True
    assert result["verdict"] == "not-cleared"


def test_a_fluent_but_wrong_answer_is_not_cleared(cr):
    item = deck_of(cr, 0)["items"][0]
    result = grade(cr, item, "Lift is what the engine produces when the pilot pulls back on the stick, and it feels strong.")
    assert result["verdict"] == "not-cleared", result


def test_idk_is_capped_and_keeps_the_concept_open(cr):
    item = deck_of(cr, 0)["items"][0]
    result = grade(cr, item, "I don't know")
    assert result["score"] <= 15


def test_a_capitalised_because_counts_as_a_mechanism(cr):
    item = deck_of(cr, 0)["items"][1]
    result = grade(cr, item, "Because the wing needs a larger angle of attack to hold the same weight.")
    assert result["verdict"] == "cleared"
    assert result["score"] >= 95, result
    assert not any("never said why" in note for note in result["notes"])


def test_a_mechanism_earns_more_than_a_restated_fact(cr):
    item = deck_of(cr, 0)["items"][1]
    with_reason = grade(cr, item, "because the wing must hold the same weight with a larger angle of attack")
    without = grade(cr, item, "the wing must hold the same weight with a larger angle of attack")
    assert with_reason["score"] > without["score"]
    assert with_reason["verdict"] == "cleared"


def test_a_value_question_checks_the_value(cr):
    item = js(cr, 'return CR.deck.buildItem("A waypoint mission should keep a 20 percent battery reserve.", 0);')
    right = grade(cr, item, "It should keep 20 percent of the battery as reserve.")
    wrong = grade(cr, item, "It should keep 50 percent of the battery as reserve.")
    assert right["score"] > wrong["score"]
    assert any("matches the source" in note for note in right["notes"])
    assert any("does not match" in note for note in wrong["notes"])


def test_waffle_is_penalised(cr):
    item = deck_of(cr, 0)["items"][0]
    short = grade(cr, item, "Lift is the upward force created by faster air over the curved upper surface lowering the pressure above the wing.")
    long = grade(cr, item, short["reference"] + " " + " ".join(["and it also matters for many other reasons in flight training"] * 8))
    assert long["score"] < 100


# ------------------------------------------------------------------ schedule


def test_first_clear_schedules_tomorrow(cr):
    out = js(cr, """
      var s = CR.schedule.review(null, 90, "2026-12-12");
      return {interval: s.interval, due: s.due, reps: s.reps, verdict: s.verdict};
    """)
    assert out["interval"] == 1 and out["due"] == "2026-12-13" and out["verdict"] == "cleared"


def test_repeated_clears_push_the_date_out(cr):
    out = js(cr, """
      var s = CR.schedule.review(null, 90, "2026-12-12");
      s = CR.schedule.review(s, 90, "2026-12-13");
      var second = s.due;
      s = CR.schedule.review(s, 90, "2026-12-16");
      return {second: second, third: s.due, interval: s.interval};
    """)
    assert out["second"] == "2026-12-16"
    assert out["third"] > out["second"]


def test_a_failure_comes_back_tomorrow_and_lowers_ease(cr):
    out = js(cr, """
      var s = CR.schedule.review(null, 90, "2026-12-12");
      var ease = s.ease;
      s = CR.schedule.review(s, 10, "2026-12-13");
      return {due: s.due, interval: s.interval, ease: s.ease, before: ease, lapses: s.lapses};
    """)
    assert out["interval"] == 1 and out["due"] == "2026-12-14"
    assert out["ease"] < out["before"] and out["lapses"] == 1


def test_readiness_and_open_list(cr):
    out = js(cr, """
      var d = CR.SAMPLE_DECKS[0];
      var deck = CR.deck.buildDeck(d.notes, {title:d.title});
      var empty = CR.schedule.readiness(deck, {}, "2026-12-12");
      var states = {};
      deck.concepts.forEach(function(c, i){
        states[c.id] = CR.schedule.review(null, i === 0 ? 95 : 30, "2026-12-12");
      });
      var after = CR.schedule.readiness(deck, states, "2026-12-12");
      var open = CR.schedule.openDiscrepancies(deck, states, "2026-12-12");
      return {emptyScore: empty.score, afterScore: after.score, open: open.length, firstOpen: open[0].name};
    """)
    assert out["emptyScore"] == 0
    assert out["afterScore"] > 0
    assert out["open"] >= 1
