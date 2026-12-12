/* Checkride — text utilities.
 * Everything here is plain, dependency-free JavaScript so the whole app can run
 * from a file:// page or a static host. No network, no model, no key.
 */
(function (CR) {
  'use strict';

  var EN_STOP = (
    'a an the is are was were be been being of to in on at by for with from as that this these those ' +
    'it its and or but if then when so because since than more less most least into over under above ' +
    'below between each other such can could may might must should would will shall do does did has ' +
    'have had not no also only very much many some any all both their they them we you your our he she ' +
    'his her there here what which who whom whose how why where while during after before once up down ' +
    'out off about around itself themselves one two through across against upon within without toward ' +
    'towards per via etc let lets make makes made use uses used using get gets got give gives given ' +
    'take takes taken keep keeps kept still even just like unlike whereas compared longer act often usually'
  ).split(' ');

  var KO_STOP = (
    '그리고 그러나 하지만 또한 즉 및 등 수 것 있다 없다 이다 하다 그 저 이 때 경우 위해 통해 대한 따라 ' +
    '그러면 왜냐하면 으로 로서 에서 에게 보다 처럼 만큼 부터 까지 이나 라도 그리고'
  ).split(' ');

  var STOP = Object.create(null);
  EN_STOP.concat(KO_STOP).forEach(function (w) { if (w) STOP[w] = true; });

  var KO_SUFFIXES = [
    '에서', '에게', '으로', '라고', '보다', '처럼', '만큼', '부터', '까지', '이나', '라도',
    '은', '는', '이', '가', '을', '를', '의', '에', '로', '와', '과', '도', '만', '한'
  ];
  var EN_SUFFIXES = ['ing', 'ies', 'es', 'ed', 's'];

  function normalize(text) {
    return String(text == null ? '' : text)
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u201C\u201D]/g, '"')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /* Sentence splitter: bullets, numbering and newlines are separators; a full stop
   * inside a number ("0.5") is not. Lines shorter than 13 characters are dropped. */
  function splitSentences(text) {
    var raw = String(text == null ? '' : text).replace(/\r\n?/g, '\n');
    var out = [];
    raw.split(/\n+/).forEach(function (line) {
      var clean = line.replace(/^[\s\u2022\u00b7\u2013\-*\u25aa]+/, '').replace(/^\d{1,2}[.)]\s+/, '').trim();
      if (!clean) return;
      var buf = '';
      for (var i = 0; i < clean.length; i++) {
        var ch = clean.charAt(i);
        buf += ch;
        var end = ch === '.' || ch === '!' || ch === '?' || ch === '\u3002';
        if (!end) continue;
        var next = clean.charAt(i + 1);
        var prev = clean.charAt(i - 1);
        if (next && next !== ' ') continue;
        if (ch === '.' && /\d/.test(prev) && /\d/.test(next)) continue;
        push(buf);
        buf = '';
      }
      push(buf);
    });
    function push(s) {
      var t = String(s || '').trim();
      if (t.length > 12) out.push(t);
    }
    return out;
  }

  function stripKo(token) {
    for (var i = 0; i < KO_SUFFIXES.length; i++) {
      var suf = KO_SUFFIXES[i];
      if (token.length - suf.length >= 2 && token.slice(-suf.length) === suf) {
        return token.slice(0, -suf.length);
      }
    }
    return token;
  }

  function stripEn(token) {
    if (token.length <= 4) return token;
    for (var i = 0; i < EN_SUFFIXES.length; i++) {
      var suf = EN_SUFFIXES[i];
      if (token.length - suf.length < 3) continue;
      if (token.slice(-suf.length) !== suf) continue;
      if (suf === 's' && /(ss|us|is)$/.test(token)) return token;
      return token.slice(0, -suf.length);
    }
    return token;
  }

  function stem(token) {
    var t = String(token || '').toLowerCase();
    if (!t) return '';
    if (/^[\uac00-\ud7a3]/.test(t)) return stripKo(t);
    return stripEn(t);
  }

  function tokenize(text) {
    var s = String(text == null ? '' : text).toLowerCase();
    var re = /[a-z][a-z'\-]*|[\uac00-\ud7a3]+/g;
    var out = [];
    var m;
    while ((m = re.exec(s)) !== null) out.push(m[0]);
    return out;
  }

  function isStop(token) {
    return STOP[token] === true || STOP[stem(token)] === true;
  }

  function contentTokens(text) {
    return tokenize(text).filter(function (t) {
      if (isStop(t)) return false;
      if (/^[\uac00-\ud7a3]/.test(t)) return t.length >= 2;
      return t.length >= 3 || /\d/.test(t);
    });
  }

  /* Key terms of a passage: unique content stems, weighted by length so that a
   * specific term ("translational") counts for more than a short one ("yaw"). */
  function keyTerms(text, max) {
    var toks = contentTokens(text);
    var seen = Object.create(null);
    var out = [];
    toks.forEach(function (t) {
      var k = stem(t);
      if (!k || seen[k]) return;
      seen[k] = true;
      out.push({ term: t, key: k, weight: Math.round((1 + Math.min(1, Math.max(0, t.length - 5) * 0.15)) * 100) / 100 });
    });
    out.sort(function (a, b) {
      if (b.weight !== a.weight) return b.weight - a.weight;
      return a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
    });
    return max ? out.slice(0, max) : out;
  }

  function termsText(terms) {
    return (terms || []).map(function (t) { return t.term || t; }).join(', ');
  }

  function pct(n) { return Math.round(n * 100) / 100; }

  CR.text = {
    normalize: normalize,
    splitSentences: splitSentences,
    tokenize: tokenize,
    stem: stem,
    contentTokens: contentTokens,
    keyTerms: keyTerms,
    isStop: isStop,
    termsText: termsText,
    pct: pct
  };
})(typeof window !== 'undefined' ? (window.CR = window.CR || {}) : (globalThis.CR = globalThis.CR || {}));
