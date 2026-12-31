(function (root) {
  'use strict';

  var PFS = root.PFS = root.PFS || {};

  var DIGIT_BATCHIM = [true, true, false, true, false, false, true, true, true, false];
  var DIGIT_RIEUL = [false, true, false, false, false, false, false, true, true, false];
  var ALPHA_BATCHIM = { l: true, m: true, n: true, r: true };
  var ALPHA_RIEUL = { l: true, r: true };

  function stripTrailingDecor(text) {
    var s = String(text || '').trim();
    if (/[)\]]$/.test(s)) {
      var stripped = s.replace(/\s*[(\[][^()\[\]]*[)\]]$/, '').trim();
      if (stripped) s = stripped;
    }
    return s.replace(/[\s"'`’”」』〉》.,!?…~]+$/g, '');
  }

  function inspectEnd(word) {
    var s = stripTrailingDecor(word);
    if (!s) return { hasBatchim: false, isRieul: false, known: false };

    var ch = s.charAt(s.length - 1);
    var code = s.charCodeAt(s.length - 1);

    if (code >= 0xac00 && code <= 0xd7a3) {
      var jong = (code - 0xac00) % 28;
      return { hasBatchim: jong !== 0, isRieul: jong === 8, known: true };
    }
    if (ch >= '0' && ch <= '9') {
      var d = ch.charCodeAt(0) - 48;
      return { hasBatchim: DIGIT_BATCHIM[d], isRieul: DIGIT_RIEUL[d], known: true };
    }
    if ((ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z')) {
      var lower = ch.toLowerCase();
      return { hasBatchim: Boolean(ALPHA_BATCHIM[lower]), isRieul: Boolean(ALPHA_RIEUL[lower]), known: true };
    }
    return { hasBatchim: false, isRieul: false, known: false };
  }

  var PAIRS = {
    '은/는': ['은', '는'],
    '는/은': ['은', '는'],
    '이/가': ['이', '가'],
    '가/이': ['이', '가'],
    '을/를': ['을', '를'],
    '를/을': ['을', '를'],
    '과/와': ['과', '와'],
    '와/과': ['과', '와'],
    '아/야': ['아', '야'],
    '야/아': ['아', '야'],
    '이라/라': ['이라', '라'],
    '으로/로': ['으로', '로'],
    '로/으로': ['으로', '로']
  };

  function pick(word, pairKey) {
    var pair = PAIRS[pairKey];
    if (!pair) return '';
    var info = inspectEnd(word);
    if (!info.known) return pair[0];
    if (pairKey === '으로/로' || pairKey === '로/으로') {
      return (!info.hasBatchim || info.isRieul) ? '로' : '으로';
    }
    return info.hasBatchim ? pair[0] : pair[1];
  }

  function attach(word, pairKey) {
    var w = String(word || '').trim();
    if (!w) return '';
    return w + pick(w, pairKey);
  }

  function formatComma(num) {
    return Math.round(Number(num) || 0).toLocaleString('ko-KR');
  }

  function formatKRW(manWon) {
    var val = Math.round(Number(manWon) || 0);
    if (val >= 10000) {
      var eok = Math.floor(val / 10000);
      var rem = val % 10000;
      if (rem === 0) return eok + '억 원';
      return eok + '억 ' + formatComma(rem) + '만 원';
    }
    return formatComma(val) + '만 원';
  }

  function formatDateKo(dateObj) {
    if (!dateObj || typeof dateObj.getFullYear !== 'function') return '';
    return dateObj.getFullYear() + '년 ' + (dateObj.getMonth() + 1) + '월 ' + dateObj.getDate() + '일';
  }

  function formatMonthKo(dateObj) {
    if (!dateObj || typeof dateObj.getFullYear !== 'function') return '';
    return dateObj.getFullYear() + '년 ' + (dateObj.getMonth() + 1) + '월';
  }

  function formatMonthDayKey(dateObj) {
    if (!dateObj || typeof dateObj.getFullYear !== 'function') return '';
    return (dateObj.getMonth() + 1) + '-' + dateObj.getDate();
  }

  PFS.josa = Object.freeze({
    inspectEnd: inspectEnd,
    pick: pick,
    attach: attach,
    formatComma: formatComma,
    formatKRW: formatKRW,
    formatDateKo: formatDateKo,
    formatMonthKo: formatMonthKo,
    formatMonthDayKey: formatMonthDayKey
  });
})(typeof window !== 'undefined' ? window : globalThis);
