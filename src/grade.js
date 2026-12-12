/* Checkride — grading.
 * An answer is scored on coverage of the source sentence's key terms, with small
 * adjustments for the answer's shape (a causal answer needs a mechanism word, a
 * value question needs the value). The score is always shown with the evidence:
 * which terms were hit, which were missed, and the sentence it came from.
 */
(function (CR) {
  'use strict';

  var T = CR.text;

  var CAUSAL_WORDS = /\b(because|since|due to|as a result|so that|therefore|thus|leads? to|causes?|results? in|makes?|drives?)\b|때문|라서|므로/;

  function verdictOf(score) {
    if (score >= 70) return 'cleared';
    if (score >= 45) return 'marginal';
    return 'not-cleared';
  }

  function bandLabel(verdict) {
    if (verdict === 'cleared') return 'Cleared';
    if (verdict === 'marginal') return 'Marginal';
    return 'Not cleared';
  }

  function answerNumbers(answer) {
    var out = [];
    var re = /\d+(?:[.,]\d+)?/g;
    var m;
    while ((m = re.exec(String(answer || ''))) !== null) out.push(parseFloat(m[0].replace(',', '')));
    return out;
  }

  function gradeAnswer(answer, item) {
    var raw = String(answer == null ? '' : answer);
    var tokens = T.tokenize(raw).map(T.stem).filter(Boolean);
    var set = Object.create(null);
    tokens.forEach(function (t) { set[t] = (set[t] || 0) + 1; });

    var expected = item.expected || [];
    var total = 0;
    var hit = 0;
    var matched = [];
    var missed = [];
    expected.forEach(function (e) {
      total += e.weight;
      if (set[e.key]) {
        hit += e.weight;
        matched.push(e.term);
      } else {
        missed.push(e.term);
      }
    });

    var notes = [];
    var result = {
      score: 0,
      verdict: 'not-cleared',
      coverage: total ? hit / total : 0,
      matched: matched,
      missed: missed,
      notes: notes,
      reference: item.reference,
      kind: item.kind,
      empty: false
    };

    if (tokens.length < 3) {
      result.empty = true;
      result.score = 0;
      result.verdict = 'not-cleared';
      notes.push(tokens.length === 0
        ? 'Nothing was written, so there is nothing to check.'
        : 'That is too short to grade. Give a sentence or two \u2014 one word is not an answer.');
      return result;
    }

    var coverage = total ? hit / total : 0;
    // Partial credit is curved: naming three of five key ideas is a pass attempt,
    // naming one is not. The exponent is stated on the Method page.
    var score = 100 * Math.pow(coverage, 0.8);

    if (item.kind === 'explain' && CAUSAL_WORDS.test(raw.toLowerCase())) {
      score += 8;
      notes.push('You gave a mechanism ("because / leads to"), which is what a why-question asks for.');
    }
    if (item.kind === 'explain' && !CAUSAL_WORDS.test(raw.toLowerCase())) {
      score -= 8;
      notes.push('You restated the fact but never said why, so the mechanism is missing.');
    }
    if (item.kind === 'measure' && (item.numbers || []).length) {
      var given = answerNumbers(raw);
      var wanted = item.numbers;
      var close = given.some(function (n) {
        return wanted.some(function (w) { return Math.abs(n - w) <= Math.max(0.5, Math.abs(w) * 0.05); });
      });
      var anyNumber = given.length > 0;
      if (close) {
        score += 10;
        notes.push('The value matches the source (' + wanted.join(', ') + ').');
      } else if (anyNumber) {
        score -= 10;
        notes.push('The value does not match the source (' + wanted.join(', ') + ').');
      } else {
        notes.push('A value question needs the number from the note.');
      }
    }
    var referenceWords = T.tokenize(item.reference).length;
    if (tokens.length > Math.max(24, referenceWords * 3)) {
      score -= 6;
      notes.push('The answer is much longer than the note. Trim it to what was asked.');
    }
    if (/\b(i (do not|don't) know|no idea|not sure)\b|모르겠|몰라/.test(raw.toLowerCase()) && coverage < 0.2) {
      score = Math.min(score, 15);
      notes.push('Marked as "I do not know", so the concept stays open.');
    }

    score = Math.max(0, Math.min(100, Math.round(score)));
    result.score = score;
    result.verdict = verdictOf(score);
    result.coverage = T.pct(coverage);

    if (result.verdict === 'cleared') {
      notes.unshift('Cleared. The answer names ' + matched.slice(0, 4).join(', ') + '.');
    } else if (result.verdict === 'marginal') {
      notes.unshift('Close. It has ' + (matched.length ? matched.slice(0, 4).join(', ') : 'nothing specific') +
        ', but a complete answer also needs ' + missed.slice(0, 4).join(', ') + '.');
    } else {
      notes.unshift('Not cleared. A complete answer names ' + expected.slice(0, 4).map(function (e) { return e.term; }).join(', ') + '.');
    }
    return result;
  }

  CR.grade = {
    gradeAnswer: gradeAnswer,
    verdictOf: verdictOf,
    bandLabel: bandLabel
  };
})(typeof window !== 'undefined' ? (window.CR = window.CR || {}) : (globalThis.CR = globalThis.CR || {}));
