/* Checkride — review log.
 * Each concept keeps its own state: the last score, how many times it has been
 * reviewed, when it comes due again, and how often it was failed. The scheduling
 * is a deliberately small version of SM-2: a cleared answer pushes the next review
 * further out, a failed one brings it back tomorrow.
 */
(function (CR) {
  'use strict';

  function todayISO(now) {
    var d = now ? new Date(now) : new Date();
    return d.toISOString().slice(0, 10);
  }

  function addDays(iso, days) {
    var d = new Date(String(iso) + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() + Math.round(days));
    return d.toISOString().slice(0, 10);
  }

  function daysBetween(from, to) {
    if (!from || !to) return 0;
    var a = new Date(String(from) + 'T00:00:00Z').getTime();
    var b = new Date(String(to) + 'T00:00:00Z').getTime();
    return Math.max(0, Math.round((b - a) / 86400000));
  }

  function newConceptState(today) {
    return {
      score: null,
      verdict: null,
      ease: 2.3,
      interval: 0,
      due: today || todayISO(),
      reps: 0,
      lapses: 0,
      attempts: 0,
      lastSeen: null
    };
  }

  function review(state, score, today) {
    var s = state ? JSON.parse(JSON.stringify(state)) : newConceptState(today);
    var day = today || todayISO();
    s.attempts = (s.attempts || 0) + 1;
    s.score = Math.max(0, Math.min(100, Math.round(score)));
    s.lastSeen = day;
    s.verdict = s.score >= 70 ? 'cleared' : s.score >= 45 ? 'marginal' : 'not-cleared';

    if (s.score >= 70) {
      s.reps = (s.reps || 0) + 1;
      if (s.reps === 1) s.interval = 1;
      else if (s.reps === 2) s.interval = 3;
      else s.interval = Math.min(120, Math.round(Math.max(3, s.interval) * s.ease));
      s.ease = Math.min(2.8, (s.ease || 2.3) + 0.05);
    } else if (s.score >= 45) {
      s.interval = Math.max(1, Math.round((s.interval || 1) * 0.6));
    } else {
      s.lapses = (s.lapses || 0) + 1;
      s.reps = 0;
      s.interval = 1;
      s.ease = Math.max(1.4, (s.ease || 2.3) - 0.2);
    }
    s.due = addDays(day, s.interval);
    return s;
  }

  function fresh(conceptState, today) {
    if (!conceptState || conceptState.score == null) return 0;
    var days = daysBetween(conceptState.lastSeen, today || todayISO());
    var decay = Math.max(0.6, 1 - days * 0.008);
    return conceptState.score * decay;
  }

  /* Readiness is the mean mastery over every concept in the deck, so an untouched
   * concept pulls the number down exactly like a failed one. */
  function readiness(deck, states, today) {
    var concepts = (deck && deck.concepts) || [];
    if (!concepts.length) return { score: 0, band: 'No deck', sampled: 0, total: 0 };
    var sum = 0;
    var sampled = 0;
    concepts.forEach(function (c) {
      var st = states && states[c.id];
      if (st && st.score != null) sampled++;
      sum += fresh(st, today);
    });
    var score = Math.round(sum / concepts.length);
    var band = score >= 80 ? 'Cleared to fly solo' : score >= 60 ? 'Supervised only' : 'Not cleared';
    return { score: score, band: band, sampled: sampled, total: concepts.length };
  }

  /* Open discrepancies: concepts that were never answered or answered below 55.
   * This is the minimum-equipment list — what must be closed before the next topic. */
  function openDiscrepancies(deck, states, today) {
    var day = today || todayISO();
    var out = [];
    ((deck && deck.concepts) || []).forEach(function (c) {
      var st = states && states[c.id];
      if (st && st.score != null && st.score >= 55) return;
      out.push({
        id: c.id,
        name: c.name,
        score: st && st.score != null ? st.score : null,
        due: st && st.due ? st.due : day,
        overdue: !!(st && st.due && st.due <= day),
        items: c.items.length
      });
    });
    out.sort(function (a, b) {
      var as = a.score == null ? -1 : a.score;
      var bs = b.score == null ? -1 : b.score;
      return as - bs;
    });
    return out;
  }

  CR.schedule = {
    todayISO: todayISO,
    addDays: addDays,
    daysBetween: daysBetween,
    newConceptState: newConceptState,
    review: review,
    fresh: fresh,
    readiness: readiness,
    openDiscrepancies: openDiscrepancies
  };
})(typeof window !== 'undefined' ? (window.CR = window.CR || {}) : (globalThis.CR = globalThis.CR || {}));
