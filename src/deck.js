/* Checkride — deck builder.
 * Turns a page of notes into an oral board: one question per sentence, each with
 * the exact source sentence it came from, the key terms a complete answer needs,
 * and a prompt that never gives the answer away.
 */
(function (CR) {
  'use strict';

  var T = CR.text;

  var CAUSAL = /\b(because|since|due to|as a result|so that|therefore|thus|leads? to|causes?|results? in)\b/;
  var DEFINE = /\b(is|are|means|refers to|is called|describes)\b/;
  var CONDITION = /^(if|when)\b/;

  function firstMatch(sentence, re) {
    var m = re.exec(sentence);
    return m ? m.index : -1;
  }

  function tidyClause(text) {
    var s = String(text || '')
      .replace(/\s+/g, ' ')
      .replace(/^[\s,;:\u2013\-]+/, '')
      .replace(/[\s,;:]+$/, '')
      .trim();
    s = s.replace(/^(the|a|an)\s+/i, '');
    if (s.length > 96) s = s.slice(0, 93).replace(/\s+\S*$/, '') + '\u2026';
    return s;
  }

  var VERB_WORDS = {
    is: 1, are: 1, was: 1, were: 1, has: 1, have: 1, must: 1, should: 1, can: 1, will: 1,
    would: 1, may: 1, might: 1, equals: 1, occurs: 1, happens: 1, causes: 1, makes: 1,
    leads: 1, means: 1, refers: 1, describes: 1, keeps: 1, holds: 1, needs: 1
  };
  var LEADING = { in: 1, on: 1, at: 1, for: 1, with: 1, from: 1, by: 1, as: 1, so: 1, and: 1, but: 1, if: 1, when: 1, its: 1, their: 1, every: 1, because: 1 };

  function looksLikeVerb(word, first) {
    var w = String(word || '').toLowerCase();
    if (VERB_WORDS[w]) return true;
    if (first) return false; // "Spacing", "Induced", "Cramming" open these notes as nouns
    return w.length >= 5 && /(ed|ing|es|s)$/.test(w);
  }

  /* The leading noun phrase of a clause: "Induced drag increases as airspeed
   * decreases" -> "Induced drag". Used as the concept name, so it must read like a
   * topic rather than a sentence. */
  function leadingPhrase(clause) {
    var words = tidyClause(clause).split(' ').filter(Boolean);
    var out = [];
    for (var i = 0; i < words.length; i++) {
      var w = words[i];
      if (!out.length) {
        if (T.isStop(w) || LEADING[w.toLowerCase()]) continue;
      }
      if (looksLikeVerb(w, out.length === 0)) break;
      out.push(w);
      if (out.length >= 3) break;
    }
    return capitalize(out.join(' '));
  }

  function capitalize(s) {
    s = String(s || '');
    if (!s) return '';
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  function blankNumbers(sentence) {
    return sentence.replace(/\d+(?:[.,]\d+)?/g, '____');
  }

  function numbersIn(sentence) {
    var out = [];
    var re = /\d+(?:[.,]\d+)?/g;
    var m;
    while ((m = re.exec(sentence)) !== null) out.push(parseFloat(m[0].replace(',', '')));
    return out;
  }

  function blankTerms(sentence, terms) {
    var out = sentence;
    (terms || []).slice(0, 2).forEach(function (t) {
      var safe = String(t.term || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (!safe) return;
      out = out.replace(new RegExp('\\b' + safe + '\\b', 'i'), '____');
    });
    return out;
  }

  /* Sentence type decides the kind of question a flight instructor would ask.
   * A definition is only assumed when the "is" sits in the first clause, so
   * "Voltage sags under load, so endurance is shorter" stays a why-question. */
  function classify(sentence) {
    var s = String(sentence);
    var lower = s.toLowerCase();
    var comma = lower.indexOf(',');
    var head = comma > 0 ? lower.slice(0, comma) : lower;
    if (/^[^,]{3,70}\b(happens|occurs)\s+when\b/.test(lower)) return 'define';
    if (DEFINE.test(head)) return 'define';
    if (CAUSAL.test(lower) || /,\s*so\b/.test(lower)) return 'explain';
    if (/\b(when|if)\b/.test(lower) || /^once\b/.test(lower)) return 'apply';
    if (/\d/.test(s)) return 'measure';
    return 'recall';
  }

  var DEFINE_MARKER = /\b(is|are|means|refers to|is called|describes)\b|\b(happens|occurs)\s+when\b/i;

  function buildItem(sentence, index) {
    var kind = classify(sentence);
    var item = {
      id: 'q' + (index + 1),
      index: index,
      kind: kind,
      reference: sentence,
      source: sentence,
      numbers: numbersIn(sentence),
      expected: [],
      prompt: '',
      cue: '',
      concept: '',
      hint: ''
    };

    if (kind === 'define') {
      var dm = DEFINE_MARKER.exec(sentence);
      var di = dm ? dm.index : -1;
      var subject = di > 0 ? leadingPhrase(sentence.slice(0, di)) : '';
      var predicate = di >= 0
        ? sentence.slice(di + dm[0].length).replace(/^\s*when\s+/i, '')
        : sentence;
      item.cue = subject || tidyClause(sentence);
      item.prompt = 'Define it. What is it, and what does it do?';
      item.expected = T.keyTerms(predicate, 6);
      item.concept = subject;
    } else if (kind === 'explain') {
      var ci = firstMatch(sentence.toLowerCase(), CAUSAL);
      if (ci < 0) ci = sentence.toLowerCase().indexOf(', so ');
      var effect = tidyClause(sentence.slice(0, ci));
      var cause = tidyClause(sentence.slice(ci).replace(/^[\s,\-]*(because|since|due to|as a result|so that|therefore|thus|so)\s*/i, ''));
      item.cue = effect || tidyClause(sentence);
      item.prompt = 'Why does this happen? Name the mechanism, not just the fact.';
      item.expected = T.keyTerms(cause, 6);
      item.concept = leadingPhrase(effect.split(',')[0]);
    } else if (kind === 'apply') {
      var mi = firstMatch(sentence.toLowerCase(), /\b(if|when)\b/);
      if (mi < 0) mi = firstMatch(sentence.toLowerCase(), /^once\b/);
      var cut = mi > 0 ? sentence.indexOf(',', mi) : -1;
      var cond = tidyClause(sentence.slice(0, cut > 0 ? cut : mi));
      var consequence = tidyClause(sentence.slice(cut > 0 ? cut + 1 : mi));
      item.cue = cond || tidyClause(sentence);
      item.prompt = 'What happens, and what does it lead to?';
      item.expected = T.keyTerms(consequence, 6);
      item.concept = leadingPhrase(cond);
    } else if (kind === 'measure') {
      var ni = sentence.search(/\d/);
      item.cue = blankNumbers(sentence);
      item.prompt = 'Give the value. How much, or how many?';
      item.expected = T.keyTerms(sentence, 5);
      item.concept = leadingPhrase(sentence.slice(0, ni));
    } else {
      var top = T.keyTerms(sentence, 2);
      item.cue = capitaliseBlank(blankTerms(sentence, top));
      item.prompt = 'Fill the gap, then explain it in your own words.';
      item.expected = T.keyTerms(sentence, 6);
      item.concept = (top[0] && top[0].term) || leadingPhrase(sentence);
    }

    if (!item.expected.length) item.expected = T.keyTerms(sentence, 5);
    if (!item.concept) item.concept = (item.expected[0] && item.expected[0].term) || tidyClause(sentence);
    item.concept = capitalize(item.concept.replace(/[\s,;:.]+$/, ''));
    item.cue = capitalize(item.cue);
    item.hint = 'One sentence is enough. A complete answer usually names ' +
      item.expected.slice(0, 3).map(function (t) { return t.term; }).join(', ') + '.';
    return item;
  }

  function capitaliseBlank(s) {
    return capitalize(String(s || ''));
  }

  function conceptId(name) {
    var s = T.stem(String(name || '').toLowerCase());
    var hash = 0;
    for (var i = 0; i < s.length; i++) hash = (hash * 31 + s.charCodeAt(i)) % 100000007;
    return 'c' + hash.toString(36) + '-' + s.replace(/[^a-z0-9\uac00-\ud7a3]+/g, '').slice(0, 14);
  }

  function buildDeck(notes, meta) {
    var sentences = T.splitSentences(notes);
    var items = sentences.map(buildItem);
    var concepts = [];
    var byId = Object.create(null);
    items.forEach(function (item) {
      var cid = conceptId(item.concept);
      item.conceptId = cid;
      if (!byId[cid]) {
        byId[cid] = { id: cid, name: item.concept, items: [] };
        concepts.push(byId[cid]);
      }
      byId[cid].items.push(item.id);
    });
    return {
      title: (meta && meta.title) || 'Untitled notes',
      notes: String(notes || ''),
      items: items,
      concepts: concepts
    };
  }

  function deckStats(deck) {
    var counts = { define: 0, explain: 0, apply: 0, measure: 0, recall: 0 };
    (deck.items || []).forEach(function (i) { counts[i.kind] = (counts[i.kind] || 0) + 1; });
    return counts;
  }

  CR.deck = {
    buildDeck: buildDeck,
    buildItem: buildItem,
    classify: classify,
    conceptId: conceptId,
    deckStats: deckStats,
    tidyClause: tidyClause
  };
})(typeof window !== 'undefined' ? (window.CR = window.CR || {}) : (globalThis.CR = globalThis.CR || {}));
