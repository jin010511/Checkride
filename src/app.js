/* Checkride — app controller.
 * Plain DOM, no framework, no network. The whole state lives in localStorage under
 * one key and the deck is rebuilt from the notes text on every load, so the app can
 * be closed and reopened without losing the log.
 */
(function (CR) {
  'use strict';

  var T = CR.text, D = CR.deck, G = CR.grade, S = CR.schedule;
  var KEY = 'checkride.v1';
  var CIRC = 2 * Math.PI * 50;

  var state = loadState();
  var deck = state.notes ? D.buildDeck(state.notes, { title: state.title }) : null;
  var graded = null;

  function $(id) { return document.getElementById(id); }

  function defaultState() {
    return {
      version: 1,
      notes: '',
      title: '',
      states: {},
      history: [],
      settings: { font: 'sans', contrast: 'normal', size: 'md' },
      session: { order: [], index: 0 }
    };
  }

  function loadState() {
    try {
      var raw = window.localStorage.getItem(KEY);
      if (!raw) return defaultState();
      var parsed = JSON.parse(raw);
      var base = defaultState();
      if (!parsed || typeof parsed !== 'object') return base;
      base.notes = typeof parsed.notes === 'string' ? parsed.notes : '';
      base.title = typeof parsed.title === 'string' ? parsed.title : '';
      base.states = parsed.states && typeof parsed.states === 'object' ? parsed.states : {};
      base.history = Array.isArray(parsed.history) ? parsed.history.slice(-200) : [];
      if (parsed.settings) base.settings = Object.assign(base.settings, parsed.settings);
      if (parsed.session && Array.isArray(parsed.session.order)) base.session = parsed.session;
      return base;
    } catch (err) {
      return defaultState();
    }
  }

  function save() {
    try { window.localStorage.setItem(KEY, JSON.stringify(state)); } catch (err) { /* private mode */ }
  }

  /* ------------------------------------------------------------------ views */
  function setView(name) {
    ['brief', 'board', 'log', 'method'].forEach(function (v) {
      var section = $('view-' + v);
      if (section) section.hidden = v !== name;
    });
    Array.prototype.forEach.call(document.querySelectorAll('.navbtn'), function (btn) {
      var on = btn.getAttribute('data-view') === name;
      btn.classList.toggle('on', on);
      if (on) btn.setAttribute('aria-current', 'page'); else btn.removeAttribute('aria-current');
    });
    if (name === 'board') renderBoard();
    if (name === 'log') renderLog();
    if (name === 'brief') renderBrief();
  }

  /* ------------------------------------------------------------------ brief */
  function renderBrief() {
    var notes = $('notes');
    if (notes.value !== state.notes) notes.value = state.notes;
    updateBriefHint();
  }

  function updateBriefHint() {
    var text = $('notes').value;
    var count = T.splitSentences(text).length;
    var hint = $('briefHint');
    var start = $('start');
    if (!text.trim()) {
      hint.textContent = 'One sentence becomes one question.';
      start.disabled = true;
      start.textContent = 'Start the board';
      return;
    }
    if (count < 2) {
      hint.textContent = 'Add at least two sentences — ' + (count === 1 ? 'one note is not a board.' : 'nothing usable yet.');
      start.disabled = true;
      start.textContent = 'Start the board';
      return;
    }
    var preview = D.buildDeck(text);
    var stats = D.deckStats(preview);
    var kinds = [];
    if (stats.define) kinds.push(stats.define + ' define');
    if (stats.explain) kinds.push(stats.explain + ' why');
    if (stats.apply) kinds.push(stats.apply + ' apply');
    if (stats.measure) kinds.push(stats.measure + ' value');
    if (stats.recall) kinds.push(stats.recall + ' recall');
    hint.textContent = count + ' questions: ' + kinds.join(' \u00b7 ');
    start.disabled = false;
    start.textContent = 'Start the board (' + count + ')';
  }

  function startBoard(text, title) {
    state.notes = text;
    state.title = title || 'Your notes';
    deck = D.buildDeck(text, { title: state.title });
    state.session = { order: deck.items.map(function (i) { return i.id; }), index: 0 };
    graded = null;
    $('answer').value = '';
    save();
    setView('board');
  }

  /* ------------------------------------------------------------------ board */
  function currentItem() {
    if (!deck || !state.session.order.length) return null;
    var id = state.session.order[state.session.index % state.session.order.length];
    for (var i = 0; i < deck.items.length; i++) if (deck.items[i].id === id) return deck.items[i];
    return deck.items[0];
  }

  function renderBoard() {
    var item = currentItem();
    if (!item) {
      $('qcount').textContent = 'No deck';
      $('qkind').textContent = '\u2014';
      $('qconcept').textContent = '';
      $('qprompt').textContent = 'Paste a page of notes on the Brief tab to open a board.';
      $('qcue').textContent = '';
      $('qbar').style.width = '0%';
      $('answer').value = '';
      $('answer').disabled = true;
      $('submit').disabled = true;
      $('reveal').disabled = true;
      $('verdict').hidden = true;
      renderSide();
      return;
    }
    $('answer').disabled = false;
    $('submit').disabled = false;
    $('reveal').disabled = false;

    var total = state.session.order.length;
    var pos = (state.session.index % total) + 1;
    $('qcount').textContent = 'Question ' + pos + ' of ' + total;
    $('qkind').textContent = item.kind.toUpperCase();
    $('qconcept').textContent = item.concept;
    $('qprompt').textContent = item.prompt;
    $('qcue').textContent = item.cue;
    $('qbar').style.width = Math.round(((pos - 1) / total) * 100) + '%';
    $('verdict').hidden = true;
    renderSide();
  }

  function renderSide() {
    var ready = deck ? S.readiness(deck, state.states) : { score: 0, band: 'No deck', sampled: 0, total: 0 };
    $('gaugeArc').style.strokeDashoffset = String(CIRC * (1 - ready.score / 100));
    $('gaugeArc').style.stroke = ready.score >= 80 ? 'var(--green)' : ready.score >= 60 ? 'var(--amber)' : 'var(--red)';
    $('gaugeNum').textContent = String(ready.score);
    $('gaugeBand').textContent = ready.band;
    $('gaugeDetail').textContent = ready.total
      ? ready.sampled + ' of ' + ready.total + ' concepts answered'
      : 'No questions answered yet.';
    $('gaugeNum').parentNode.parentNode.setAttribute('aria-label',
      'Readiness ' + ready.score + ' percent, ' + ready.band + ', ' + ready.sampled + ' of ' + ready.total + ' concepts answered');

    var mel = deck ? S.openDiscrepancies(deck, state.states).slice(0, 6) : [];
    var list = $('melList');
    list.innerHTML = '';
    if (!mel.length) {
      var empty = document.createElement('li');
      empty.className = 'muted small';
      empty.textContent = deck ? 'Nothing open. Every concept is above 45.' : 'Nothing open yet.';
      list.appendChild(empty);
      return;
    }
    mel.forEach(function (row) {
      var li = document.createElement('li');
      var name = document.createElement('span');
      name.textContent = row.name;
      var due = document.createElement('span');
      due.className = 'due' + (row.overdue ? ' overdue' : '');
      due.textContent = row.score == null ? 'new' : String(row.score) + ' \u00b7 ' + row.due;
      li.appendChild(name);
      li.appendChild(due);
      list.appendChild(li);
    });
  }

  function submitAnswer(skip) {
    var item = currentItem();
    if (!item) return;
    var answer = skip ? '' : $('answer').value;
    var result = G.gradeAnswer(answer, item);
    graded = result;

    var prev = state.states[item.conceptId] || S.newConceptState();
    state.states[item.conceptId] = S.review(prev, result.score);
    state.history.push({
      at: new Date().toISOString(),
      item: item.id,
      concept: item.concept,
      kind: item.kind,
      score: result.score,
      verdict: result.verdict
    });
    state.history = state.history.slice(-200);
    save();
    showVerdict(result, item);
    renderSide();
  }

  function showVerdict(result, item) {
    var box = $('verdict');
    box.hidden = false;

    var band = $('vband');
    band.textContent = G.bandLabel(result.verdict) + (result.empty ? ' (no answer)' : '');
    band.className = 'vband ' + result.verdict;
    band.setAttribute('tabindex', '-1');
    $('vscore').textContent = String(result.score);

    var notes = $('vnotes');
    notes.innerHTML = '';
    (result.notes || []).forEach(function (line) {
      var li = document.createElement('li');
      li.textContent = line;
      notes.appendChild(li);
    });

    fillTerms($('vmatched'), result.matched, 'hit', 'nothing specific');
    fillTerms($('vmissed'), result.missed, 'miss', 'nothing \u2014 all key terms were named');
    $('vreference').textContent = item.reference;

    $('qbar').style.width = Math.round((((state.session.index % state.session.order.length) + 1) / state.session.order.length) * 100) + '%';
    band.focus();
  }

  function fillTerms(host, terms, cls, emptyText) {
    host.innerHTML = '';
    if (!terms || !terms.length) {
      var none = document.createElement('span');
      none.className = 'muted small';
      none.textContent = emptyText;
      host.appendChild(none);
      return;
    }
    terms.forEach(function (term) {
      var span = document.createElement('span');
      span.className = 'term ' + cls;
      span.textContent = term;
      host.appendChild(span);
    });
  }

  /* -------------------------------------------------------------------- log */
  function renderLog() {
    $('logDeck').textContent = deck
      ? deck.title + ' \u00b7 ' + deck.items.length + ' questions \u00b7 ' + deck.concepts.length + ' concepts'
      : 'No deck loaded yet. Paste notes on the Brief tab.';

    var tbody = $('conceptTable').querySelector('tbody');
    tbody.innerHTML = '';
    if (!deck) return;
    deck.concepts.forEach(function (c) {
      var st = state.states[c.id];
      var tr = document.createElement('tr');
      var tdName = document.createElement('td');
      tdName.textContent = c.name;
      var tdScore = document.createElement('td');
      tdScore.className = 'num';
      tdScore.textContent = st && st.score != null ? String(st.score) : '\u2014';
      var tdReps = document.createElement('td');
      tdReps.className = 'num';
      tdReps.textContent = st ? String(st.attempts || 0) : '0';
      var tdDue = document.createElement('td');
      tdDue.className = 'num';
      tdDue.textContent = st && st.score != null ? st.due : '\u2014';
      var tdState = document.createElement('td');
      var verdict = st && st.verdict ? st.verdict : 'open';
      tdState.className = 'state-' + verdict;
      tdState.textContent = verdict === 'open' ? 'open' : G.bandLabel(verdict);
      [tdName, tdScore, tdReps, tdDue, tdState].forEach(function (td) { tr.appendChild(td); });
      tbody.appendChild(tr);
    });

    var hist = $('history');
    hist.innerHTML = '';
    if (!state.history.length) {
      var none = document.createElement('li');
      none.className = 'muted small';
      none.textContent = 'Nothing yet.';
      hist.appendChild(none);
      return;
    }
    state.history.slice(-12).reverse().forEach(function (h) {
      var li = document.createElement('li');
      var when = document.createElement('span');
      when.className = 'when';
      when.textContent = String(h.at || '').slice(0, 10);
      var what = document.createElement('span');
      what.textContent = h.concept;
      var score = document.createElement('span');
      score.className = 'state-' + h.verdict;
      score.textContent = h.score + ' \u00b7 ' + G.bandLabel(h.verdict);
      var kind = document.createElement('span');
      kind.className = 'muted small';
      kind.textContent = h.kind;
      li.appendChild(when);
      li.appendChild(what);
      li.appendChild(score);
      li.appendChild(kind);
      hist.appendChild(li);
    });
  }

  /* --------------------------------------------------------------- settings */
  function applySettings() {
    var root = document.documentElement;
    root.setAttribute('data-font', state.settings.font === 'readable' ? 'readable' : 'sans');
    root.setAttribute('data-contrast', state.settings.contrast === 'high' ? 'high' : 'normal');
    root.setAttribute('data-size', state.settings.size === 'lg' ? 'lg' : 'md');
    $('t-font').setAttribute('aria-pressed', state.settings.font === 'readable' ? 'true' : 'false');
    $('t-contrast').setAttribute('aria-pressed', state.settings.contrast === 'high' ? 'true' : 'false');
    $('t-size').setAttribute('aria-pressed', state.settings.size === 'lg' ? 'true' : 'false');
  }

  function toggleSetting(key, onValue, offValue) {
    state.settings[key] = state.settings[key] === onValue ? offValue : onValue;
    applySettings();
    save();
  }

  /* ----------------------------------------------------------------- wiring */
  function wire() {
    Array.prototype.forEach.call(document.querySelectorAll('.navbtn'), function (btn) {
      btn.addEventListener('click', function () { setView(btn.getAttribute('data-view')); });
    });

    Array.prototype.forEach.call(document.querySelectorAll('[data-sample]'), function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-sample');
        var sample = (CR.SAMPLE_DECKS || []).filter(function (s) { return s.id === id; })[0];
        if (!sample) return;
        $('notes').value = sample.notes;
        updateBriefHint();
        startBoard(sample.notes, sample.title);
      });
    });

    $('notes').addEventListener('input', updateBriefHint);
    $('start').addEventListener('click', function () {
      var text = $('notes').value;
      if (T.splitSentences(text).length < 2) return;
      startBoard(text, 'Your notes');
    });

    $('submit').addEventListener('click', function () { submitAnswer(false); });
    $('reveal').addEventListener('click', function () { submitAnswer(true); });
    $('next').addEventListener('click', function () {
      state.session.index = (state.session.index + 1) % state.session.order.length;
      graded = null;
      $('answer').value = '';
      save();
      renderBoard();
      $('answer').focus();
    });
    $('again').addEventListener('click', function () {
      $('verdict').hidden = true;
      $('answer').focus();
    });

    $('answer').addEventListener('keydown', function (ev) {
      if ((ev.metaKey || ev.ctrlKey) && ev.key === 'Enter') {
        ev.preventDefault();
        if ($('verdict').hidden) submitAnswer(false);
        else $('next').click();
      }
    });

    $('t-font').addEventListener('click', function () { toggleSetting('font', 'readable', 'sans'); });
    $('t-contrast').addEventListener('click', function () { toggleSetting('contrast', 'high', 'normal'); });
    $('t-size').addEventListener('click', function () { toggleSetting('size', 'lg', 'md'); });

    $('export').addEventListener('click', function () {
      var payload = JSON.stringify({
        version: state.version,
        title: state.title,
        notes: state.notes,
        states: state.states,
        history: state.history,
        exportedAt: new Date().toISOString()
      }, null, 2);
      var blob = new Blob([payload], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'checkride-' + S.todayISO() + '.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    });

    $('import').addEventListener('change', function (ev) {
      var file = ev.target.files && ev.target.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        try {
          var data = JSON.parse(String(reader.result));
          if (!data || typeof data.notes !== 'string') throw new Error('no notes');
          state.notes = data.notes;
          state.title = data.title || 'Imported deck';
          state.states = data.states || {};
          state.history = Array.isArray(data.history) ? data.history : [];
          deck = D.buildDeck(state.notes, { title: state.title });
          state.session = { order: deck.items.map(function (i) { return i.id; }), index: 0 };
          save();
          renderLog();
          renderBrief();
        } catch (err) {
          window.alert('That file is not a Checkride export.');
        }
      };
      reader.readAsText(file);
    });

    $('reset').addEventListener('click', function () {
      if (!window.confirm('Delete this deck and its whole review log?')) return;
      state = defaultState();
      deck = null;
      try { window.localStorage.removeItem(KEY); } catch (err) { /* ignore */ }
      applySettings();
      $('notes').value = '';
      renderBrief();
      renderLog();
      renderSide();
      setView('brief');
    });
  }

  function boot() {
    $('gaugeArc').style.strokeDasharray = String(CIRC);
    applySettings();
    wire();
    setView(state.notes ? 'board' : 'brief');
    renderSide();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window.CR);
